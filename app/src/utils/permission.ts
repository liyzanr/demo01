import type { MenuNode } from '@/types/permission'

/**
 * 权限码匹配：与后端 `permission_matches` 保持完全一致。
 * - `*` 放行全部
 * - `prefix:*` 前缀匹配（同时匹配 prefix 本身）
 * - 其余精确匹配
 */
export function permissionMatches(owned: string, required: string): boolean {
  if (!owned || !required) return false
  if (owned === '*') return true
  if (owned.endsWith(':*')) {
    const prefix = owned.slice(0, -1) // "agent:"
    return required === prefix.slice(0, -1) || required.startsWith(prefix)
  }
  return owned === required
}

/** 已拥有权限中任意一项能否覆盖 required */
export function hasPermissionIn(owned: Iterable<string>, required: string): boolean {
  for (const item of owned) {
    if (permissionMatches(item, required)) return true
  }
  return false
}

/** 是否拥有 codes 中任意一项（any-of 语义） */
export function hasAnyPermissionIn(owned: Iterable<string>, codes: string[]): boolean {
  return codes.some((code) => hasPermissionIn(owned, code))
}

/** 过滤用户可见菜单：只保留已授权、且非空容器 */
export function filterMenuTree(nodes: MenuNode[], owned: Iterable<string>): MenuNode[] {
  const result: MenuNode[] = []
  for (const node of nodes) {
    const children = filterMenuTree(node.children, owned)
    const granted = hasPermissionIn(owned, node.code)
    if (children.length > 0) {
      result.push({ ...node, children })
    } else if (granted && node.children.length === 0) {
      // 叶子菜单直接按授权判断；原本是容器但无可见子级时不展示空分组
      result.push({ ...node, children: [] })
    }
  }
  return result
}
