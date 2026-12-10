import { describe, it, expect } from 'vitest'
import { permissionMatches, hasPermissionIn, hasAnyPermissionIn, filterMenuTree } from '@/utils/permission'
import type { MenuNode } from '@/types/permission'

const node = (code: string, children: MenuNode[] = []): MenuNode => ({
  id: 1,
  code,
  name: code,
  path: `/${code}`,
  icon: null,
  sort: 1,
  children,
})

describe('permissionMatches 通配符匹配', () => {
  it('`*` 放行全部权限', () => {
    expect(permissionMatches('*', 'system:user:create')).toBe(true)
    expect(permissionMatches('*', 'agent:menu')).toBe(true)
  })

  it('`prefix:*` 匹配前缀本身与前缀下的权限', () => {
    expect(permissionMatches('agent:*', 'agent')).toBe(true)
    expect(permissionMatches('agent:*', 'agent:menu')).toBe(true)
    expect(permissionMatches('agent:*', 'agent:create')).toBe(true)
    expect(permissionMatches('agent:*', 'agent:monitor:view')).toBe(true)
  })

  it('`prefix:*` 不跨模块匹配', () => {
    expect(permissionMatches('agent:*', 'model:create')).toBe(false)
    expect(permissionMatches('system:user:*', 'system:role:menu')).toBe(false)
  })

  it('普通权限码只做精确匹配', () => {
    expect(permissionMatches('agent:create', 'agent:create')).toBe(true)
    expect(permissionMatches('agent:create', 'agent:update')).toBe(false)
    expect(permissionMatches('agent:create', 'agent:menu')).toBe(false)
  })

  it('空值不会误判为通过', () => {
    expect(permissionMatches('', 'agent:menu')).toBe(false)
    expect(permissionMatches('agent:menu', '')).toBe(false)
  })
})

describe('hasPermissionIn / hasAnyPermissionIn', () => {
  it('任意已拥有权限命中即通过', () => {
    const owned = new Set(['dashboard:menu', 'agent:*'])
    expect(hasPermissionIn(owned, 'agent:delete')).toBe(true)
    expect(hasPermissionIn(owned, 'model:delete')).toBe(false)
  })

  it('any-of 语义：命中任意一个 required 即通过', () => {
    const owned = ['model:menu']
    expect(hasAnyPermissionIn(owned, ['model:create', 'model:menu'])).toBe(true)
    expect(hasAnyPermissionIn(owned, ['model:create', 'model:update'])).toBe(false)
  })
})

describe('filterMenuTree 菜单过滤', () => {
  const tree: MenuNode[] = [
    node('dashboard:menu'),
    node('agent:menu', [node('agent:create')]),
    node('system:menu', [
      node('system:user:menu'),
      node('system:role:menu'),
    ]),
    node('analytics:menu'),
  ]

  it('只保留已授权菜单', () => {
    const result = filterMenuTree(tree, ['dashboard:menu', 'agent:menu', 'agent:create'])
    expect(result.map((n) => n.code)).toEqual(['dashboard:menu', 'agent:menu'])
  })

  it('仅授权容器菜单本身时不显示空分组', () => {
    expect(filterMenuTree(tree, ['system:menu'])).toEqual([])
  })

  it('父级容器只要有可见子菜单就保留（父级码不必授权）', () => {
    const result = filterMenuTree(tree, ['system:role:menu'])
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('system:menu')
    expect(result[0].children.map((c) => c.code)).toEqual(['system:role:menu'])
  })

  it('通配符可授权整组菜单', () => {
    const result = filterMenuTree(tree, ['agent:*', 'system:*'])
    expect(result.map((n) => n.code)).toEqual(['agent:menu', 'system:menu'])
  })

  it('无授权时返回空树', () => {
    expect(filterMenuTree(tree, [])).toEqual([])
  })
})
