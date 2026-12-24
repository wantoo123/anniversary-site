import { CircleNotch } from '@phosphor-icons/react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import PublicApp from './PublicApp'
import { publicApi } from './lib/api'
import { isAdminPath } from './lib/share'
import { applyTheme, cacheTheme, initialTheme, type SiteTheme } from './lib/theme'

const AdminApp = lazy(() => import('./admin/AdminApp'))

function App() {
  const [theme, setTheme] = useState<SiteTheme>(() => initialTheme())

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    let cancelled = false
    publicApi
      .getTheme()
      .then((next) => {
        if (cancelled) return
        cacheTheme(next)
        setTheme(next)
      })
      .catch(() => {
        // 读取服务端风格失败时，继续使用注入/本地缓存的风格。
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleThemeChange = useCallback((next: SiteTheme) => {
    cacheTheme(next)
    setTheme(next)
  }, [])

  if (isAdminPath()) {
    return (
      <Suspense
        fallback={
          <div className="admin admin--login">
            <div className="admin__lamp" aria-hidden="true" />
            <div className="admin-boot" role="status">
              <CircleNotch className="spin" size={26} weight="bold" aria-hidden="true" />
              <p>正在打开管理台…</p>
            </div>
            <div className="admin__grain" aria-hidden="true" />
          </div>
        }
      >
        <AdminApp theme={theme} onThemeChange={handleThemeChange} />
      </Suspense>
    )
  }
  return <PublicApp />
}

export default App
