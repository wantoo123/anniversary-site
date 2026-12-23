import { CircleNotch, Key } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { adminApi } from '../lib/api'
import { readError } from './admin-utils'
import WaxSeal from '../components/WaxSeal'

export default function LoginView({ onAuthed, notice = '' }: { onAuthed: () => void; notice?: string }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!password) {
      setError('请输入管理密码')
      return
    }
    setBusy(true)
    setError('')
    try {
      await adminApi.login(password)
      onAuthed()
    } catch (err) {
      setError(readError(err))
      setBusy(false)
    }
  }

  return (
    <div className="admin admin--login">
      <div className="admin__lamp" aria-hidden="true" />
      <main className="login">
        <form className="login__card" onSubmit={handleSubmit}>
          <span className="login__seal">
            <WaxSeal char="启" size="lg" />
          </span>
          <p className="login__eyebrow">SEALBOX · 管理台</p>
          <h1 className="login__title">打开你的信匣</h1>
          <p className="login__lead">输入管理密码，管理礼物盒、信件与分享链接。</p>

          <div className="login__form">
            <label className="field__label" htmlFor="admin-password">
              管理密码
            </label>
            <div className={`login__input-wrap${error ? ' login__input-wrap--error' : ''}`}>
              <Key size={17} weight="bold" aria-hidden="true" />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (error) setError('')
                }}
                placeholder="输入管理密码"
                autoComplete="current-password"
                autoFocus
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
            {error ? (
              <p id="login-error" className="login__error" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="btn btn--primary login__submit" disabled={busy}>
              {busy ? <CircleNotch className="spin" size={18} weight="bold" aria-hidden="true" /> : null}
              {busy ? '正在验证…' : '进入管理台'}
            </button>
          </div>

          <p className="login__foot">
            密码来自服务端环境变量 <code>ADMIN_PASSWORD</code>
            <a href="/">返回前台</a>
          </p>
        </form>
      </main>
      <div className="admin__grain" aria-hidden="true" />
    </div>
  )
}
