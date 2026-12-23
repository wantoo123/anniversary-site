import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowSquareOut,
  CircleNotch,
  Copy,
  FloppyDisk,
  LinkSimple,
  Plus,
  Trash,
  Warning,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { adminApi, type AdminBox, type AdminLetter } from '../lib/api'
import type { GiftCover } from '../lib/gift'
import ConfirmDialog from './ConfirmDialog'
import LetterEditor from './LetterEditor'
import {
  copyText,
  createDraftBox,
  createLetter,
  formatDateTime,
  readError,
  shareUrlFor,
  toBoxInput,
} from './admin-utils'

type BoxEditorScreenProps = {
  boxId: number | 'new'
  onBack: () => void
  notify: (message: string) => void
  onDirtyChange?: (dirty: boolean) => void
}

type ScreenState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; box: AdminBox }

type ConfirmKind = 'back' | 'delete' | 'rotate' | 'reset-reads'

type ConfirmCopy = {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  tone: 'danger' | 'normal'
}

function confirmCopyFor(kind: ConfirmKind, box: AdminBox): ConfirmCopy {
  switch (kind) {
    case 'back':
      return {
        title: '放弃未保存的修改？',
        body: '返回礼物盒列表后，这次修改的内容不会保留。',
        confirmLabel: '放弃修改',
        cancelLabel: '继续编辑',
        tone: 'danger',
      }
    case 'delete':
      return {
        title: '删除这只礼物盒？',
        body: `「${box.cover.kicker || box.cover.title || '未命名礼物盒'}」里的所有信件、分享链接与拆信记录都会被永久删除，无法恢复。`,
        confirmLabel: '永久删除',
        cancelLabel: '先留着',
        tone: 'danger',
      }
    case 'rotate':
      return {
        title: '更换分享链接？',
        body: '之前发出去的旧链接会立刻失效，需要把新链接重新发给对方。拆信记录会保留。',
        confirmLabel: '更换链接',
        cancelLabel: '先不换',
        tone: 'normal',
      }
    case 'reset-reads':
      return {
        title: '清空拆信记录？',
        body: '对方的拆信进度、已读标记和打开记录都会清空，需要从头开始拆信。分享链接不会改变。',
        confirmLabel: '清空记录',
        cancelLabel: '先不清空',
        tone: 'danger',
      }
  }
}

function SharePanel({
  box,
  onCopy,
  onRotate,
  onResetReads,
}: {
  box: AdminBox
  onCopy: () => void
  onRotate: () => void
  onResetReads: () => void
}) {
  const link = shareUrlFor(box.shareToken)
  const readCount = box.letters.filter((letter) => letter.readAt).length
  const percent = box.letters.length > 0 ? Math.round((readCount / box.letters.length) * 100) : 0

  return (
    <section className="share-panel" aria-labelledby="share-title">
      <div className="share-panel__head">
        <div>
          <p className="admin-kicker">SHARE LINK</p>
          <h2 id="share-title">分享给收信人</h2>
        </div>
        <div className="share-panel__stats">
          <span className={`status-chip${box.firstViewedAt ? ' status-chip--seen' : ''}`}>
            {box.firstViewedAt ? '已打开链接' : '尚未打开'}
          </span>
          <span className={`status-chip${box.visitedAt ? ' status-chip--seen' : ''}`}>
            {box.visitedAt ? '已进匣' : '还没进匣'}
          </span>
        </div>
      </div>

      <div className="share-panel__link">
        <LinkSimple size={17} weight="bold" aria-hidden="true" />
        <code>{link}</code>
        <button type="button" className="admin-btn admin-btn--primary admin-btn--small" onClick={onCopy}>
          <Copy size={15} weight="bold" aria-hidden="true" />
          复制链接
        </button>
        <a className="admin-btn admin-btn--outline admin-btn--small" href={link} target="_blank" rel="noreferrer">
          <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
          打开
        </a>
      </div>

      <p className="share-panel__note">
        直接把链接发给对方即可。不同的链接对应不同的礼物盒；拆信进度按礼物盒保存在服务器上，换设备打开同一链接也会同步。
      </p>

      <div className="share-panel__progress">
        <div className="share-panel__progress-text">
          <span>收信进度</span>
          <strong>
            {readCount} / {box.letters.length} 封已拆
          </strong>
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label="收信进度"
          aria-valuemin={0}
          aria-valuemax={Math.max(box.letters.length, 1)}
          aria-valuenow={readCount}
        >
          <span className="progress__bar" style={{ width: `${percent}%` }} />
        </div>
        <span className="share-panel__last">
          {box.lastViewedAt ? `最近打开：${formatDateTime(box.lastViewedAt)}` : '还没有打开记录'}
        </span>
      </div>

      <div className="share-panel__tools">
        <button type="button" className="share-tool" onClick={onRotate}>
          <ArrowClockwise size={15} weight="bold" aria-hidden="true" />
          更换分享链接
        </button>
        <button type="button" className="share-tool" onClick={onResetReads}>
          <ArrowCounterClockwise size={15} weight="bold" aria-hidden="true" />
          清空拆信记录
        </button>
      </div>
    </section>
  )
}

function BoxEditor({
  initialBox,
  onBack,
  notify,
  onDirtyChange,
}: {
  initialBox: AdminBox
  onBack: () => void
  notify: (message: string) => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [box, setBox] = useState<AdminBox>(initialBox)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(initialBox.letters[0]?.id ?? null)
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const initialTempMin = initialBox.letters.reduce((min, letter) => (letter.id < 0 ? Math.min(min, letter.id) : min), 0)
  const nextTempId = useRef(initialTempMin === 0 ? -1 : initialTempMin - 1)

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  useEffect(
    () => () => {
      onDirtyChange?.(false)
    },
    [onDirtyChange],
  )

  useEffect(() => {
    if (!dirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])

  const editBox = (updater: (current: AdminBox) => AdminBox) => {
    setBox(updater)
    setDirty(true)
    setError('')
  }

  const patchBox = (patch: Partial<AdminBox>) => {
    editBox((current) => ({ ...current, ...patch }))
  }

  const patchCover = (patch: Partial<GiftCover>) => {
    editBox((current) => ({ ...current, cover: { ...current.cover, ...patch } }))
  }

  const updateLetter = (id: number, updater: (letter: AdminLetter) => AdminLetter) => {
    editBox((current) => ({
      ...current,
      letters: current.letters.map((letter) => (letter.id === id ? updater(letter) : letter)),
    }))
  }

  const patchLetter = (id: number, patch: Partial<AdminLetter>) => {
    updateLetter(id, (letter) => ({ ...letter, ...patch }))
  }

  const addLetter = () => {
    const id = nextTempId.current
    nextTempId.current -= 1
    const letter = createLetter(box.letters.length, id)
    editBox((current) => ({ ...current, letters: [...current.letters, letter] }))
    setExpandedId(id)
    window.setTimeout(() => {
      document.getElementById(`letter-card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }, 80)
  }

  const moveLetter = (id: number, direction: -1 | 1) => {
    editBox((current) => {
      const index = current.letters.findIndex((letter) => letter.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.letters.length) return current
      const letters = [...current.letters]
      ;[letters[index], letters[target]] = [letters[target], letters[index]]
      return { ...current, letters }
    })
  }

  const removeLetter = (id: number) => {
    editBox((current) => ({ ...current, letters: current.letters.filter((letter) => letter.id !== id) }))
    if (expandedId === id) setExpandedId(null)
  }

  const handleCopyLink = async () => {
    const ok = await copyText(shareUrlFor(box.shareToken))
    notify(ok ? '分享链接已复制' : '复制失败，请手动选中链接复制')
  }

  const handleBack = () => {
    if (dirty) {
      setConfirm('back')
      return
    }
    onBack()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const wasNew = box.id <= 0
    const expandedIndex = expandedId === null ? -1 : box.letters.findIndex((letter) => letter.id === expandedId)
    setSaving(true)
    setError('')
    try {
      const input = toBoxInput(box)
      const saved = wasNew ? await adminApi.createBox(input) : await adminApi.updateBox(box.id, input)
      setBox(saved)
      setDirty(false)
      const nextExpanded = expandedIndex >= 0 ? saved.letters[expandedIndex] : saved.letters[0]
      setExpandedId(nextExpanded?.id ?? null)
      notify(wasNew ? '礼物盒已封好，专属分享链接已生成' : '修改已保存')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(readError(err))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  const handleConfirm = async () => {
    if (!confirm) return
    if (confirm === 'back') {
      setConfirm(null)
      onBack()
      return
    }
    if (box.id <= 0) {
      setConfirm(null)
      return
    }
    setConfirmBusy(true)
    try {
      if (confirm === 'delete') {
        await adminApi.deleteBox(box.id)
        setConfirmBusy(false)
        setConfirm(null)
        notify('礼物盒已删除')
        onBack()
        return
      }
      if (confirm === 'rotate') {
        const saved = await adminApi.rotateShare(box.id)
        setBox((current) => ({ ...current, shareToken: saved.shareToken, updatedAt: saved.updatedAt }))
        setConfirm(null)
        setConfirmBusy(false)
        notify('已更换分享链接，旧链接已失效')
        return
      }
      if (confirm === 'reset-reads') {
        const saved = await adminApi.resetReads(box.id)
        setBox((current) => ({
          ...current,
          letters: current.letters.map((letter) => ({ ...letter, readAt: null })),
          visitedAt: null,
          firstViewedAt: null,
          lastViewedAt: null,
          updatedAt: saved.updatedAt,
        }))
        setConfirm(null)
        setConfirmBusy(false)
        notify('拆信记录已清空')
      }
    } catch (err) {
      setConfirm(null)
      setConfirmBusy(false)
      notify(readError(err))
    }
  }

  const dialogCopy = confirm ? confirmCopyFor(confirm, box) : null

  return (
    <form className="editor" onSubmit={handleSubmit} noValidate>
      <div className="editor__bar">
        <button type="button" className="editor__back" onClick={handleBack}>
          <ArrowLeft size={17} weight="bold" aria-hidden="true" />
          返回礼物盒
        </button>
        <div className="editor__bar-meta">
          <span className={`editor__state${dirty ? ' editor__state--dirty' : ''}`}>
            {dirty ? '有未保存的修改' : box.id > 0 ? '所有修改已保存' : '新礼物盒尚未保存'}
          </span>
          <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
            {saving ? (
              <CircleNotch className="spin" size={17} weight="bold" aria-hidden="true" />
            ) : (
              <FloppyDisk size={17} weight="bold" aria-hidden="true" />
            )}
            {saving ? '正在封存…' : box.id > 0 ? '保存修改' : '封好并生成链接'}
          </button>
        </div>
      </div>

      <header className="editor__heading">
        <p className="admin-kicker">{box.id > 0 ? `BOX #${box.id}` : 'NEW GIFT BOX'}</p>
        <h1 className="admin-title">{box.id > 0 ? '编辑礼物盒' : '新建礼物盒'}</h1>
        <p className="admin-subtitle">
          {box.id > 0
            ? `致 ${box.recipient || '…'} · ${box.cover.title || '未命名'}`
            : '把想说的话封进去。保存后会自动生成专属分享链接，并在这里显示对方的拆信进度。'}
        </p>
      </header>

      {error ? (
        <div className="form-alert" role="alert">
          <Warning size={18} weight="bold" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {box.id > 0 ? (
        <SharePanel
          box={box}
          onCopy={() => void handleCopyLink()}
          onRotate={() => setConfirm('rotate')}
          onResetReads={() => setConfirm('reset-reads')}
        />
      ) : (
        <div className="editor__hint">保存后会生成类似 <code>https://你的域名/#口令</code> 的专属链接，只有拿到链接的人才能打开这只匣子。</div>
      )}

      <section className="paper-panel" aria-labelledby="section-cover">
        <div className="paper-panel__head">
          <span className="paper-panel__no">01</span>
          <div>
            <h2 id="section-cover">封面与基本信息</h2>
            <p>收信人打开链接后，第一眼看到的就是这些。</p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span className="field__label">收礼人</span>
            <input
              className="input"
              value={box.recipient}
              onChange={(event) => patchBox({ recipient: event.target.value })}
              maxLength={50}
              placeholder="例如：小满"
            />
          </label>
          <label className="field">
            <span className="field__label">落款人</span>
            <input
              className="input"
              value={box.sender}
              onChange={(event) => patchBox({ sender: event.target.value })}
              maxLength={50}
              placeholder="例如：阿澈"
            />
          </label>
          <label className="field">
            <span className="field__label">封匣日期</span>
            <input
              className="input"
              type="date"
              value={box.sealedAt}
              onChange={(event) => patchBox({ sealedAt: event.target.value })}
            />
          </label>
          <label className="field">
            <span className="field__label">封面火漆印字</span>
            <input
              className="input"
              value={box.cover.sealMark}
              onChange={(event) => patchCover({ sealMark: event.target.value })}
              maxLength={4}
              placeholder="启"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">封面小标题</span>
            <input
              className="input"
              value={box.cover.kicker}
              onChange={(event) => patchCover({ kicker: event.target.value })}
              maxLength={100}
              placeholder="例如：给小满的礼物盒"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">封面大标题</span>
            <input
              className="input"
              value={box.cover.title}
              onChange={(event) => patchCover({ title: event.target.value })}
              maxLength={100}
              placeholder="例如：见字如面"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">封面导语</span>
            <textarea
              className="input"
              rows={3}
              value={box.cover.lead}
              onChange={(event) => patchCover({ lead: event.target.value })}
              maxLength={5000}
              placeholder="一两句话，告诉对方匣子里装着什么。"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">火漆下方提示语</span>
            <input
              className="input"
              value={box.cover.cta}
              onChange={(event) => patchCover({ cta: event.target.value })}
              maxLength={200}
              placeholder="例如：按下信封上的火漆"
            />
          </label>
        </div>
      </section>

      <section className="paper-panel" aria-labelledby="section-box">
        <div className="paper-panel__head">
          <span className="paper-panel__no">02</span>
          <div>
            <h2 id="section-box">匣中与收尾</h2>
            <p>进入匣中后的标题、说明，以及全部拆完时出现的话。</p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span className="field__label">匣中页面标题</span>
            <input
              className="input"
              value={box.box.title}
              onChange={(event) => editBox((current) => ({ ...current, box: { ...current.box, title: event.target.value } }))}
              maxLength={100}
              placeholder="例如：匣中六封"
            />
          </label>
          <label className="field">
            <span className="field__label">收尾标题</span>
            <input
              className="input"
              value={box.closing.title}
              onChange={(event) =>
                editBox((current) => ({ ...current, closing: { ...current.closing, title: event.target.value } }))
              }
              maxLength={100}
              placeholder="例如：六封都拆完了"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">匣中标题下的说明</span>
            <textarea
              className="input"
              rows={3}
              value={box.box.note}
              onChange={(event) => editBox((current) => ({ ...current, box: { ...current.box, note: event.target.value } }))}
              maxLength={5000}
              placeholder="例如：挑一封顺眼的，慢慢拆。"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">全部拆完后的收尾文字</span>
            <textarea
              className="input"
              rows={3}
              value={box.closing.text}
              onChange={(event) =>
                editBox((current) => ({ ...current, closing: { ...current.closing, text: event.target.value } }))
              }
              maxLength={5000}
              placeholder="例如：信纸会旧，字还在。"
            />
          </label>
        </div>
      </section>

      <section className="paper-panel" aria-labelledby="section-letters">
        <div className="letters-head">
          <div className="paper-panel__head">
            <span className="paper-panel__no">03</span>
            <div>
              <h2 id="section-letters">匣中的信</h2>
              <p>每一封信都是一只信封。可以调整顺序、设置启封日期，并在信纸里自由组合内容块。</p>
            </div>
          </div>
          <button type="button" className="admin-btn admin-btn--paper-outline" onClick={addLetter}>
            <Plus size={16} weight="bold" aria-hidden="true" />
            添加一封信
          </button>
        </div>

        {box.letters.length === 0 ? (
          <div className="letters-empty">
            <p>匣子里还没有信。先加一封，写上第一句话吧。</p>
            <button type="button" className="admin-btn admin-btn--paper-outline" onClick={addLetter}>
              <Plus size={16} weight="bold" aria-hidden="true" />
              添加第一封信
            </button>
          </div>
        ) : (
          <div className="letter-list">
            {box.letters.map((letter, index) => (
              <LetterEditor
                key={letter.id}
                letter={letter}
                index={index}
                total={box.letters.length}
                expanded={expandedId === letter.id}
                onToggle={() => setExpandedId((current) => (current === letter.id ? null : letter.id))}
                onMove={(direction) => moveLetter(letter.id, direction)}
                onRemove={() => removeLetter(letter.id)}
                onPatch={(patch) => patchLetter(letter.id, patch)}
              />
            ))}
          </div>
        )}
      </section>

      {box.id > 0 ? (
        <section className="danger-zone" aria-label="危险操作">
          <div>
            <h2>删除这只礼物盒</h2>
            <p>礼物盒、所有信件、分享链接和拆信记录都会被永久删除，无法恢复。</p>
          </div>
          <button type="button" className="admin-btn admin-btn--danger-outline" onClick={() => setConfirm('delete')}>
            <Trash size={16} weight="bold" aria-hidden="true" />
            删除礼物盒
          </button>
        </section>
      ) : null}

      <div className="editor__foot">
        <p className="editor__foot-note">
          {dirty ? '修改还没有保存，收信人现在看到的仍是上一次保存的版本。' : '保存后立即生效，收信人刷新页面即可看到最新内容。'}
        </p>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
          {saving ? (
            <CircleNotch className="spin" size={17} weight="bold" aria-hidden="true" />
          ) : (
            <FloppyDisk size={17} weight="bold" aria-hidden="true" />
          )}
          {saving ? '正在封存…' : box.id > 0 ? '保存修改' : '封好并生成链接'}
        </button>
      </div>

      <ConfirmDialog
        open={confirm !== null && dialogCopy !== null}
        title={dialogCopy?.title ?? ''}
        body={dialogCopy?.body ?? ''}
        confirmLabel={dialogCopy?.confirmLabel}
        cancelLabel={dialogCopy?.cancelLabel}
        tone={dialogCopy?.tone}
        busy={confirmBusy}
        onConfirm={() => void handleConfirm()}
        onCancel={() => {
          if (!confirmBusy) setConfirm(null)
        }}
      />
    </form>
  )
}

export default function BoxEditorScreen({ boxId, onBack, notify, onDirtyChange }: BoxEditorScreenProps) {
  const [state, setState] = useState<ScreenState>(() =>
    boxId === 'new' ? { status: 'ready', box: createDraftBox() } : { status: 'loading' },
  )
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (boxId === 'new') return
    let cancelled = false
    adminApi
      .getBox(boxId)
      .then((box) => {
        if (!cancelled) setState({ status: 'ready', box })
      })
      .catch((err) => {
        if (!cancelled) setState({ status: 'error', message: readError(err) })
      })
    return () => {
      cancelled = true
    }
  }, [boxId, reloadKey])

  if (state.status === 'loading') {
    return (
      <div className="admin-loading" role="status">
        <CircleNotch className="spin" size={24} weight="bold" aria-hidden="true" />
        <span>正在拆开礼物盒…</span>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <section className="admin-error" role="alert">
        <span className="admin-error__icon" aria-hidden="true">
          <Warning size={22} weight="bold" />
        </span>
        <h2>礼物盒没有加载出来</h2>
        <p>{state.message}</p>
        <div className="admin-error__actions">
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={() => {
              setState({ status: 'loading' })
              setReloadKey((key) => key + 1)
            }}
          >
            再试一次
          </button>
          <button type="button" className="admin-btn admin-btn--quiet" onClick={onBack}>
            返回列表
          </button>
        </div>
      </section>
    )
  }

  return (
    <BoxEditor
      key={`${boxId}-${reloadKey}`}
      initialBox={state.box}
      onBack={onBack}
      notify={notify}
      onDirtyChange={onDirtyChange}
    />
  )
}
