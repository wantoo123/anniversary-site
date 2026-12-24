import { Check, CircleNotch, Eye, SignOut } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { adminApi } from '../lib/api'
import { EASE_OUT } from '../lib/motion'
import WaxSeal from '../components/WaxSeal'
import BoxEditorScreen from './BoxEditor'
import BoxListView from './BoxListView'
import ConfirmDialog from './ConfirmDialog'
import LoginView from './LoginView'
import { readError } from './admin-utils'
import type { SiteTheme } from '../lib/theme'

type AuthState = 'checking' | 'guest' | 'authed'
type View = { name: 'list' } | { name: 'editor'; boxId: number | 'new' }

export default function AdminApp({
  theme,
  onThemeChange,
}: {
  theme: SiteTheme
  onThemeChange: (theme: SiteTheme) => void
}) {
  const reduce = useReducedMotion()
  const [auth, setAuth] = useState<AuthState>('checking')
  const [bootError, setBootError] = useState('')
  const [view, setView] = useState<View>({ name: 'list' })
  const [editorDirty, setEditorDirty] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [logoutConfirm, setLogoutConfirm] = useState(false)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const toastTimer = useRef<number | null>(null)

  useEffect(() => {
    document.title = '管理台 · 封信匣'
  }, [])

  useEffect(() => {
    let cancelled = false
    adminApi
      .me()
      .then((ok) => {
        if (!cancelled) setAuth(ok ? 'authed' : 'guest')
      })
      .catch((err) => {
        if (cancelled) return
        setAuth('guest')
        setBootError(readError(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuth('guest')
      setView({ name: 'list' })
      setEditorDirty(false)
    }
    window.addEventListener('sealbox:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('sealbox:unauthorized', handleUnauthorized)
  }, [])

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    },
    [],
  )

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }, [])

  const handleAuthed = () => {
    setBootError('')
    setAuth('authed')
    setView({ name: 'list' })
  }

  const doLogout = async () => {
    if (logoutBusy) return
    setLogoutBusy(true)
    try {
      await adminApi.logout()
      setLogoutConfirm(false)
      setLogoutBusy(false)
      setEditorDirty(false)
      setView({ name: 'list' })
      setAuth('guest')
    } catch (err) {
      setLogoutConfirm(false)
      setLogoutBusy(false)
      notify(readError(err))
    }
  }

  const handleLogoutClick = () => {
    if (editorDirty) {
      setLogoutConfirm(true)
      return
    }
    void doLogout()
  }

  if (auth === 'checking') {
    return (
      <div className="admin admin--login">
        <div className="admin__lamp" aria-hidden="true" />
        <div className="admin-boot" role="status">
          <CircleNotch className="spin" size={26} weight="bold" aria-hidden="true" />
          <p>正在打开管理台…</p>
        </div>
        <div className="admin__grain" aria-hidden="true" />
      </div>
    )
  }

  if (auth === 'guest') {
    return <LoginView onAuthed={handleAuthed} notice={bootError} />
  }

  return (
    <div className="admin">
      <div className="admin__lamp" aria-hidden="true" />

      <header className="admin-top">
        <div className="admin-brand">
          <WaxSeal char="封" size="sm" />
          <span className="admin-brand__text">
            <strong>封信匣</strong>
            <span>管理台</span>
          </span>
        </div>
        <nav className="admin-top__nav" aria-label="管理台导航">
          <a className="admin-top__link" href="/" target="_blank" rel="noreferrer">
            <Eye size={16} weight="bold" aria-hidden="true" />
            查看前台
          </a>
          <button type="button" className="admin-top__link" onClick={handleLogoutClick}>
            <SignOut size={16} weight="bold" aria-hidden="true" />
            退出
          </button>
        </nav>
      </header>

      <main className="admin-main">
        {view.name === 'list' ? (
          <BoxListView
            theme={theme}
            onThemeChange={onThemeChange}
            onCreate={() => setView({ name: 'editor', boxId: 'new' })}
            onEdit={(boxId) => setView({ name: 'editor', boxId })}
            notify={notify}
          />
        ) : (
          <BoxEditorScreen
            key={view.boxId}
            boxId={view.boxId}
            onBack={() => {
              setEditorDirty(false)
              setView({ name: 'list' })
            }}
            notify={notify}
            onDirtyChange={setEditorDirty}
          />
        )}
      </main>

      <div className="admin-toast-wrap" aria-live="polite">
        <AnimatePresence>
          {toast ? (
            <motion.div
              key="toast"
              className="admin-toast"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: reduce ? 0.01 : 0.24, ease: EASE_OUT }}
            >
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>{toast}</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <ConfirmDialog
        open={logoutConfirm}
        title="退出管理台？"
        body="还有尚未保存的修改，退出后这些修改会丢失。"
        confirmLabel="退出登录"
        cancelLabel="继续编辑"
        tone="danger"
        busy={logoutBusy}
        onConfirm={() => void doLogout()}
        onCancel={() => {
          if (!logoutBusy) setLogoutConfirm(false)
        }}
      />

      <div className="admin__grain" aria-hidden="true" />
    </div>
  )
}
