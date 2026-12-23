import { ArrowClockwise, ArrowRight } from '@phosphor-icons/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { tokenFromInput } from '../lib/share'
import WaxSeal from './WaxSeal'

function PaperState({
  seal,
  title,
  children,
}: {
  seal: string
  title: string
  children: ReactNode
}) {
  return (
    <div className="public-state">
      <section className="paper-card public-state__card">
        <span className="paper-card__seal">
          <WaxSeal char={seal} size="lg" />
        </span>
        <p className="paper-card__eyebrow">SEALBOX · 封信匣</p>
        <h1 className="paper-card__title">{title}</h1>
        {children}
      </section>
    </div>
  )
}

export function LandingStage({ onEnter }: { onEnter: (token: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const token = tokenFromInput(value)
    if (!token) {
      setError('没有认出有效的口令。可以粘贴完整分享链接，也可以只填 # 后面的口令。')
      return
    }
    setError('')
    onEnter(token)
  }

  return (
    <div className="public-state">
      <section className="paper-card public-state__card" aria-labelledby="landing-title">
        <span className="paper-card__seal">
          <WaxSeal char="封" size="lg" />
        </span>
        <p className="paper-card__eyebrow">SEALBOX · 封信匣</p>
        <h1 id="landing-title" className="paper-card__title">
          有一只匣子
          <br />
          在等它的收信人
        </h1>
        <p className="paper-card__lead">
          把收到的礼物盒链接粘贴进来，或直接输入 <span className="paper-card__hash">#</span> 后面的口令。
        </p>

        <form className="landing__form" onSubmit={handleSubmit} noValidate>
          <label className="visually-hidden" htmlFor="share-input">
            礼物盒口令或分享链接
          </label>
          <div className={`landing__field${error ? ' landing__field--error' : ''}`}>
            <span className="landing__field-mark" aria-hidden="true">
              #
            </span>
            <input
              id="share-input"
              className="landing__input"
              type="text"
              value={value}
              onChange={(event) => {
                setValue(event.target.value)
                if (error) setError('')
              }}
              placeholder="粘贴链接，或输入口令"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'share-input-error' : undefined}
            />
          </div>
          {error ? (
            <p id="share-input-error" className="landing__error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn--primary landing__submit">
            启封这只匣子
            <ArrowRight size={17} weight="bold" aria-hidden="true" />
          </button>
        </form>

        <div className="paper-card__foot landing__foot">
          <span>这里没有公开的匣子，只有拿到链接的人才能打开。</span>
          <a href="/admin">管理员入口</a>
        </div>
      </section>
    </div>
  )
}

export function LoadingStage({ label = '正在启封…' }: { label?: string }) {
  return (
    <div className="public-state" role="status" aria-live="polite">
      <div className="public-loading">
        <span className="public-loading__seal">
          <WaxSeal char="封" size="lg" />
        </span>
        <p className="public-loading__text">{label}</p>
      </div>
    </div>
  )
}

export function MissingStage({ onReset }: { onReset: () => void }) {
  return (
    <PaperState seal="空" title="这只匣子不在这里">
      <p className="paper-card__lead">
        链接可能抄漏了一个字符，或者这只匣子已经被收回。核对一下分享链接，再试一次。
      </p>
      <div className="paper-card__actions">
        <button type="button" className="btn btn--primary" onClick={onReset}>
          重新输入口令
        </button>
      </div>
      <div className="paper-card__foot landing__foot">
        <span>这里没有公开的匣子，只有拿到链接的人才能打开。</span>
        <a href="/admin">管理员入口</a>
      </div>
    </PaperState>
  )
}

export function ErrorStage({
  message,
  onRetry,
  onReset,
}: {
  message: string
  onRetry: () => void
  onReset: () => void
}) {
  return (
    <PaperState seal="候" title="暂时打不开匣子">
      <p className="paper-card__lead">{message}</p>
      <div className="paper-card__actions">
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          <ArrowClockwise size={17} weight="bold" aria-hidden="true" />
          再试一次
        </button>
        <button type="button" className="paper-card__quiet-button" onClick={onReset}>
          换个口令
        </button>
      </div>
      <div className="paper-card__foot landing__foot">
        <span>如果一直打不开，可能是服务正在重启，请稍后再来。</span>
        <a href="/admin">管理员入口</a>
      </div>
    </PaperState>
  )
}
