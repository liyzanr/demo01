import { Navigate, useLocation } from 'react-router-dom'
import { authService } from '@/services/auth'
import { PermissionProvider, usePermission } from '@/contexts/PermissionContext'

interface AuthGuardProps {
  children: React.ReactNode
}

/** 登录态就绪前的占位，避免菜单/按钮闪烁 */
function PermissionGate({ children }: { children: React.ReactNode }) {
  const { user, loading, error, refresh } = usePermission()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3 text-sm text-gray-500">
          <div className="h-8 w-8 rounded-full border-2 border-gray-200 border-t-blue-500 animate-spin" />
          正在加载权限…
        </div>
      </div>
    )
  }

  if (!user) {
    // token 仍在说明是加载失败（网络/服务异常），展示重试，避免与登录页互相跳转
    if (authService.isLoggedIn()) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-gray-50 px-6 text-center">
          <p className="text-lg font-medium text-gray-900">权限加载失败</p>
          <p className="text-sm text-gray-500 max-w-md">{error || '请检查网络或后端服务后重试'}</p>
          <div className="flex gap-3 mt-2">
            <button className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm" onClick={() => void refresh()}>
              重新加载
            </button>
            <button
              className="px-4 py-2 rounded-md border border-gray-300 text-sm"
              onClick={async () => { await authService.logout(); window.location.href = '/login' }}
            >
              重新登录
            </button>
          </div>
        </div>
      )
    }
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const location = useLocation()

  if (!authService.isLoggedIn()) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return (
    <PermissionProvider>
      <PermissionGate>{children}</PermissionGate>
    </PermissionProvider>
  )
}
