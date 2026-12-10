/** RBAC 权限类型定义（与 docs/prd/PROJECT_SPEC_V2.md 对齐） */

export interface RoleBrief {
  id: number
  code: string
  name: string
}

export interface CurrentUser {
  id: number
  username: string
  email: string
  is_superuser: boolean
  roles: RoleBrief[]
  permissions: string[]
}

export type PermissionType = 'menu' | 'button' | 'api'

/** 当前用户可见菜单 */
export interface MenuNode {
  id: number
  code: string
  name: string
  path: string | null
  icon: string | null
  sort: number
  children: MenuNode[]
}

/** 权限树节点（权限管理 / 角色分配共用） */
export interface PermissionNode {
  id: number
  code: string
  name: string
  type: PermissionType
  parent_id: number | null
  path: string | null
  icon: string | null
  sort: number
  visible: boolean
  status: boolean
  legacy: boolean
  children: PermissionNode[]
}

export interface PermissionContextValue {
  user: CurrentUser | null
  permissions: Set<string>
  menus: MenuNode[]
  isSuperuser: boolean
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  hasPermission: (code: string) => boolean
  hasAnyPermission: (codes: string[]) => boolean
}
