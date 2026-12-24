import {
  ArrowSquareOut,
  Check,
  CircleNotch,
  Copy,
  LinkSimple,
  MoonStars,
  PencilSimple,
  Plus,
  Sun,
  Warning,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { adminApi, type BoxSummary } from '../lib/api'
import type { SiteTheme } from '../lib/theme'
import WaxSeal from '../components/WaxSeal'
import { copyText, formatDate, formatDateTime, readError, shareUrlFor } from './admin-utils'

type BoxListViewProps = {
  theme: SiteTheme
  onThemeChange: (theme: SiteTheme) => void
  onCreate: () => void
  onEdit: (id: number) => void
  notify: (message: string) => void
}

const THEME_OPTIONS: Array<{
  value: SiteTheme
  label: string
  latin: string
  description: string
  icon: typeof Sun
}> = [
  {
    value: 'diffuse',
    label: '瓷青柔光',
    latin: 'Diffuse Gradient',
    description: '浅色光场与霜面卡片',
    icon: Sun,
  },
  {
    value: 'lacquer',
    label: '朱漆暗面',
    latin: 'Lacquer',
    description: '朱漆、暖灯与信笺纸',
    icon: MoonStars,
  },
]

export default function BoxListView({ theme, onThemeChange, onCreate, onEdit, notify }: BoxListViewProps) {
  const [boxes, setBoxes] = useState<BoxSummary[] | null>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [pendingTheme, setPendingTheme] = useState<SiteTheme | null>(null)

  useEffect(() => {
    let cancelled = false
    adminApi
      .listBoxes()
      .then((items) => {
        if (!cancelled) setBoxes(items)
      })
      .catch((err) => {
        if (!cancelled) setError(readError(err))
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const handleCopy = async (token: string) => {
    const ok = await copyText(shareUrlFor(token))
    notify(ok ? '分享链接已复制' : '复制失败，请手动选中链接复制')
  }

  const handleThemeSelect = async (next: SiteTheme) => {
    if (next === theme || pendingTheme) return
    setPendingTheme(next)
    try {
      const saved = await adminApi.updateTheme(next)
      onThemeChange(saved)
      notify(`已切换为「${THEME_OPTIONS.find((item) => item.value === saved)?.label ?? saved}」`)
    } catch (err) {
      notify(readError(err))
    } finally {
      setPendingTheme(null)
    }
  }

  return (
    <div className="boxes-view">
      <header className="admin-head">
        <div>
          <p className="admin-kicker">YOUR GIFT BOXES</p>
          <h1 className="admin-title">礼物盒</h1>
          <p className="admin-subtitle">每一只匣子都有自己的分享链接与拆信进度。写下信，封好，再把链接交给那个人。</p>
        </div>
        <button type="button" className="admin-btn admin-btn--primary" onClick={onCreate}>
          <Plus size={17} weight="bold" aria-hidden="true" />
          新建礼物盒
        </button>
      </header>

      <section className="theme-panel" aria-labelledby="theme-panel-title">
        <div className="theme-panel__copy">
          <p className="admin-kicker">APPEARANCE</p>
          <h2 id="theme-panel-title">页面风格</h2>
          <p>选一套气质，管理台与收信人看到的前台会一起切换。</p>
        </div>
        <div className="theme-panel__options" role="group" aria-label="页面风格">
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon
            const active = theme === option.value
            const busy = pendingTheme === option.value
            return (
              <button
                key={option.value}
                type="button"
                className={`theme-option${active ? ' theme-option--active' : ''}`}
                aria-pressed={active}
                disabled={pendingTheme !== null}
                onClick={() => void handleThemeSelect(option.value)}
              >
                <span className="theme-option__icon" aria-hidden="true">
                  <Icon size={18} weight="bold" />
                </span>
                <span className="theme-option__text">
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                  <em>{option.latin}</em>
                </span>
                <span className="theme-option__check" aria-hidden="true">
                  {busy ? <CircleNotch className="spin" size={15} weight="bold" /> : active ? <Check size={15} weight="bold" /> : null}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {error ? (
        <section className="admin-error" role="alert">
          <span className="admin-error__icon" aria-hidden="true">
            <Warning size={22} weight="bold" />
          </span>
          <h2>礼物盒列表没有加载出来</h2>
          <p>{error}</p>
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={() => {
              setError('')
              setBoxes(null)
              setReloadKey((key) => key + 1)
            }}
          >
            再试一次
          </button>
        </section>
      ) : boxes === null ? (
        <div className="admin-loading" role="status">
          <CircleNotch className="spin" size={24} weight="bold" aria-hidden="true" />
          <span>正在打开匣子…</span>
        </div>
      ) : boxes.length === 0 ? (
        <section className="admin-empty">
          <span className="admin-empty__seal">
            <WaxSeal char="匣" size="lg" />
          </span>
          <p className="admin-kicker">EMPTY DESK</p>
          <h2>还没有礼物盒</h2>
          <p>写下第一封信，封好火漆，再把生成的专属链接发出去。</p>
          <button type="button" className="admin-btn admin-btn--primary" onClick={onCreate}>
            <Plus size={17} weight="bold" aria-hidden="true" />
            新建第一只礼物盒
          </button>
        </section>
      ) : (
        <div className="box-grid">
          {boxes.map((box) => {
            const link = shareUrlFor(box.shareToken)
            const percent = box.letterCount > 0 ? Math.round((box.readCount / box.letterCount) * 100) : 0
            const statusLabel = box.visitedAt ? '已进匣' : box.firstViewedAt ? '已打开链接' : '还没被打开'
            return (
              <article className="box-card" key={box.id}>
                <div className="box-card__top">
                  <WaxSeal char={box.sealMark || '匣'} size="md" />
                  <div className="box-card__heading">
                    <p className="box-card__kicker">{box.kicker || '未命名礼物盒'}</p>
                    <h2 className="box-card__title">{box.title || '无标题'}</h2>
                    <p className="box-card__to">
                      致 {box.recipient || '…'} <span>· 自 {box.sender || '…'}</span>
                    </p>
                  </div>
                </div>

                <div className="box-card__progress">
                  <div className="box-card__progress-head">
                    <span>拆信进度</span>
                    <span>
                      <strong>{box.readCount}</strong> / {box.letterCount} 封
                    </span>
                  </div>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-label="拆信进度"
                    aria-valuemin={0}
                    aria-valuemax={Math.max(box.letterCount, 1)}
                    aria-valuenow={box.readCount}
                  >
                    <span className="progress__bar" style={{ width: `${percent}%` }} />
                  </div>
                </div>

                <div className="box-card__meta">
                  <span className={`status-chip${box.firstViewedAt ? ' status-chip--seen' : ''}`}>{statusLabel}</span>
                  <span className="box-card__date">
                    {box.lastViewedAt ? `最近 ${formatDateTime(box.lastViewedAt)}` : `封于 ${formatDate(box.sealedAt)}`}
                  </span>
                </div>

                <div className="box-card__share">
                  <span className="box-card__share-label">
                    <LinkSimple size={14} weight="bold" aria-hidden="true" />
                    分享链接
                  </span>
                  <div className="share-box">
                    <code>{link}</code>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => void handleCopy(box.shareToken)}
                      aria-label="复制分享链接"
                      title="复制分享链接"
                    >
                      <Copy size={15} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="box-card__actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--primary admin-btn--small"
                    onClick={() => onEdit(box.id)}
                  >
                    <PencilSimple size={15} weight="bold" aria-hidden="true" />
                    编辑内容
                  </button>
                  <a className="admin-btn admin-btn--paper-outline admin-btn--small" href={link} target="_blank" rel="noreferrer">
                    <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
                    打开匣子
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
