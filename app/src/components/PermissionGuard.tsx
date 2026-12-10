import { Navigate, useLocation } from 'react-router-dom'
import { usePermission } from '@/contexts/PermissionContext'

interface PermissionGuardProps {
  /** 路由所需权限码；数组表示 any-of */
  code?: string | string[]
  children: React.ReactNode
}

/**
 * 路由级权限守卫：加载中展示占位，未登录跳登录页，无权限跳 /403。
 */
export default function PermissionGuard({ code, children }: PermissionGuardProps) {
  const { loading, user, hasAnyPermission } = usePermission()
  const location = useLocation()

  if (loading) {
    return (
      <div className="p-6">
        <div className="h-6 w-40 rounded bg-gray-200 animate-pulse" />
        <div className="mt-4 h-40 rounded-lg bg-gray-100 animate-pulse" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (code) {
    const codes = Array.isArray(code) ? code : [code]
    if (!hasAnyPermission(codes)) {
      return <Navigate to="/403" replace state={{ from: location.pathname }} />
    }
  }

  return <>{children}</>
}
