import { usePermission } from '@/contexts/PermissionContext'

interface PermissionProps {
  /** 所需权限码；传入数组时按 any-of 语义 */
  code: string | string[]
  /** hide：无权限不渲染（默认）；disable：保留但禁用 */
  mode?: 'hide' | 'disable'
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * 按钮/区块级权限控制。
 * 前端隐藏只是体验优化，安全边界始终在服务端。
 */
export default function Permission({ code, mode = 'hide', fallback = null, children }: PermissionProps) {
  const { hasAnyPermission } = usePermission()
  const codes = Array.isArray(code) ? code : [code]
  const allowed = hasAnyPermission(codes)

  if (allowed) return <>{children}</>
  if (mode === 'disable') {
    return (
      <span
        aria-disabled="true"
        className="pointer-events-none opacity-50"
        title="无权限执行该操作"
        tabIndex={-1}
        onKeyDown={(e) => e.preventDefault()}
      >
        {children}
      </span>
    )
  }
  return <>{fallback}</>
}
