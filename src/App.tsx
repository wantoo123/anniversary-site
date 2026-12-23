import { CircleNotch } from '@phosphor-icons/react'
import { lazy, Suspense } from 'react'
import PublicApp from './PublicApp'
import { isAdminPath } from './lib/share'

const AdminApp = lazy(() => import('./admin/AdminApp'))

function App() {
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
        <AdminApp />
      </Suspense>
    )
  }
  return <PublicApp />
}

export default App
