import {
  ArrowDown,
  ArrowUp,
  CaretDown,
  Check,
  Image,
  MusicNotes,
  Quotes,
  TextAa,
  Trash,
} from '@phosphor-icons/react'
import type { AdminLetter } from '../lib/api'
import type { GiftBlock } from '../lib/gift'
import WaxSeal from '../components/WaxSeal'
import BlockEditor from './BlockEditor'
import { chineseNumeral, createBlock, formatDateTime } from './admin-utils'

type LetterEditorProps = {
  letter: AdminLetter
  index: number
  total: number
  expanded: boolean
  onToggle: () => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  onPatch: (patch: Partial<AdminLetter>) => void
}

export default function LetterEditor({
  letter,
  index,
  total,
  expanded,
  onToggle,
  onMove,
  onRemove,
  onPatch,
}: LetterEditorProps) {
  const bodyId = `letter-body-${letter.id}`

  const addBlock = (type: GiftBlock['type']) => {
    onPatch({ blocks: [...letter.blocks, createBlock(type)] })
  }

  const changeBlock = (blockIndex: number, next: GiftBlock) => {
    onPatch({ blocks: letter.blocks.map((block, current) => (current === blockIndex ? next : block)) })
  }

  const moveBlock = (blockIndex: number, direction: -1 | 1) => {
    const target = blockIndex + direction
    if (target < 0 || target >= letter.blocks.length) return
    const next = [...letter.blocks]
    ;[next[blockIndex], next[target]] = [next[target], next[blockIndex]]
    onPatch({ blocks: next })
  }

  return (
    <article className={`letter-card${expanded ? ' letter-card--open' : ''}`} id={`letter-card-${letter.id}`}>
      <div className="letter-card__head">
        <button
          type="button"
          className="letter-card__toggle"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={bodyId}
        >
          <WaxSeal char={letter.seal || '信'} size="sm" />
          <span className="letter-card__summary">
            <span className="letter-card__eyebrow">
              {letter.label || `第${chineseNumeral(index + 1)}封`} · 火漆「{letter.seal || '信'}」
            </span>
            <span className="letter-card__title">{letter.title || '还没写标题'}</span>
          </span>
          <span className={`status-chip${letter.readAt ? ' status-chip--seen' : ''}`}>
            {letter.readAt ? '已读' : '未读'}
          </span>
          <CaretDown size={17} weight="bold" className="letter-card__caret" aria-hidden="true" />
        </button>
        <div className="letter-card__tools">
          <button
            type="button"
            className="icon-btn icon-btn--small"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="上移这封信"
            title="上移这封信"
          >
            <ArrowUp size={15} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--small"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="下移这封信"
            title="下移这封信"
          >
            <ArrowDown size={15} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--small icon-btn--danger"
            onClick={onRemove}
            aria-label="删除这封信"
            title="删除这封信"
          >
            <Trash size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {expanded ? (
        <div className="letter-card__body" id={bodyId}>
          {letter.readAt ? (
            <p className="letter-card__read-note">
              <Check size={14} weight="bold" aria-hidden="true" />
              对方已在 {formatDateTime(letter.readAt)} 拆开这封信
            </p>
          ) : null}

          <div className="form-grid">
            <label className="field">
              <span className="field__label">火漆印字</span>
              <input
                className="input"
                value={letter.seal}
                onChange={(event) => onPatch({ seal: event.target.value })}
                maxLength={4}
                placeholder="壹"
              />
            </label>
            <label className="field">
              <span className="field__label">信封编号</span>
              <input
                className="input"
                value={letter.label}
                onChange={(event) => onPatch({ label: event.target.value })}
                maxLength={40}
                placeholder="第一封"
              />
            </label>
            <label className="field">
              <span className="field__label">
                启封日期 <em>可选</em>
              </span>
              <input
                className="input"
                type="date"
                value={letter.unlockAt || ''}
                onChange={(event) => onPatch({ unlockAt: event.target.value })}
              />
              <span className="field__hint">留空表示现在就能拆；填了日期则当天 0 点（按服务器时区）启封。</span>
            </label>
            <label className="field">
              <span className="field__label">
                这封信的落款 <em>可选</em>
              </span>
              <input
                className="input"
                value={letter.signoff}
                onChange={(event) => onPatch({ signoff: event.target.value })}
                maxLength={50}
                placeholder="留空使用落款人名字"
              />
              <span className="field__hint">留空时信纸末尾使用「落款人」。</span>
            </label>
            <label className="field field--full">
              <span className="field__label">信件标题</span>
              <input
                className="input"
                value={letter.title}
                onChange={(event) => onPatch({ title: event.target.value })}
                maxLength={100}
                placeholder="例如：那晚的仙女棒"
              />
            </label>
          </div>

          <div className="blocks">
            <div className="blocks__head">
              <h3>信纸内容</h3>
              <p>按顺序从上往下排，可以自由组合正文、引语、照片和点歌。</p>
            </div>

            {letter.blocks.length === 0 ? (
              <p className="blocks__empty">这封信还是空白信纸，从下面加一个内容块吧。</p>
            ) : (
              <div className="blocks__list">
                {letter.blocks.map((block, blockIndex) => (
                  <BlockEditor
                    key={`${block.type}-${blockIndex}`}
                    block={block}
                    index={blockIndex}
                    total={letter.blocks.length}
                    onChange={(next) => changeBlock(blockIndex, next)}
                    onMove={(direction) => moveBlock(blockIndex, direction)}
                    onRemove={() =>
                      onPatch({ blocks: letter.blocks.filter((_, current) => current !== blockIndex) })
                    }
                  />
                ))}
              </div>
            )}

            <div className="blocks__add" role="group" aria-label="添加内容块">
              <span className="blocks__add-label">添加内容块</span>
              <button type="button" className="add-chip" onClick={() => addBlock('text')}>
                <TextAa size={15} weight="bold" aria-hidden="true" />
                正文
              </button>
              <button type="button" className="add-chip" onClick={() => addBlock('quote')}>
                <Quotes size={15} weight="bold" aria-hidden="true" />
                引语
              </button>
              <button type="button" className="add-chip" onClick={() => addBlock('photo')}>
                <Image size={15} weight="bold" aria-hidden="true" />
                照片
              </button>
              <button type="button" className="add-chip" onClick={() => addBlock('song')}>
                <MusicNotes size={15} weight="bold" aria-hidden="true" />
                点歌
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  )
}
