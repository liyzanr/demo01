/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '@/services/auth'
import { ApiError } from '@/services/api/client'
import { hasAnyPermissionIn, hasPermissionIn } from '@/utils/permission'
import type { CurrentUser, MenuNode, PermissionContextValue } from '@/types/permission'

const PermissionContext = createContext<PermissionContextValue | null>(null)

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [menus, setMenus] = useState<MenuNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!authService.isLoggedIn()) {
      setUser(null)
      setMenus([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [me, menuTree] = await Promise.all([authService.getMe(), authService.getMenus()])
      setUser(me)
      setMenus(menuTree)
    } catch (err) {
      setUser(null)
      setMenus([])
      if (err instanceof ApiError && (err.status === 401 || err.code === 401)) {
        await authService.logout()
        setError('登录已过期，请重新登录')
      } else {
        setError(err instanceof Error ? err.message : '加载权限失败')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const permissions = useMemo(() => new Set(user?.permissions ?? []), [user])
  const isSuperuser = user?.is_superuser ?? false

  const hasPermission = useCallback(
    (code: string) => {
      if (isSuperuser) return true
      return hasPermissionIn(permissions, code)
    },
    [isSuperuser, permissions],
  )

  const hasAnyPermission = useCallback(
    (codes: string[]) => {
      if (isSuperuser) return true
      return hasAnyPermissionIn(permissions, codes)
    },
    [isSuperuser, permissions],
  )

  const value = useMemo<PermissionContextValue>(
    () => ({
      user,
      permissions,
      menus,
      isSuperuser,
      loading,
      error,
      refresh: load,
      hasPermission,
      hasAnyPermission,
    }),
    [user, permissions, menus, isSuperuser, loading, error, load, hasPermission, hasAnyPermission],
  )

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}

export function usePermission(): PermissionContextValue {
  const ctx = useContext(PermissionContext)
  if (!ctx) throw new Error('usePermission 必须在 PermissionProvider 内使用')
  return ctx
}
