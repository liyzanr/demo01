import { describe, it, expect } from 'vitest'
import {
  buildPermissionTree,
  buildMenuTree,
  getFlatPermissions,
  MENU_DEFS,
  BUTTON_DEFS,
  MOCK_ROLE_PERMISSIONS,
  LEGACY_CODES,
} from '@/services/mock/data/permission'

describe('权限目录（PRD 9.1 / 9.2）', () => {
  it('菜单权限共 16 项', () => {
    const menus = getFlatPermissions().filter((p) => p.type === 'menu')
    expect(menus).toHaveLength(16)
    expect(MENU_DEFS).toHaveLength(16)
  })

  it('按钮权限共 59 项，且每项都挂载到菜单父级', () => {
    const buttons = getFlatPermissions().filter((p) => p.type === 'button' && !p.legacy)
    expect(buttons).toHaveLength(59)
    expect(BUTTON_DEFS).toHaveLength(59)
    const menuCodes = new Set(MENU_DEFS.map((m) => m.code))
    for (const [, parent] of BUTTON_DEFS) {
      expect(menuCodes.has(parent)).toBe(true)
    }
  })

  it('兼容权限保留为 legacy 且不可见', () => {
    const legacy = getFlatPermissions().filter((p) => p.legacy)
    expect(legacy).toHaveLength(LEGACY_CODES.length)
    legacy.forEach((p) => {
      expect(p.visible).toBe(false)
      expect(p.status).toBe(true)
    })
  })

  it('权限码全局唯一', () => {
    const codes = getFlatPermissions().map((p) => p.code)
    expect(new Set(codes).size).toBe(codes.length)
  })
})

describe('buildPermissionTree', () => {
  it('默认树只包含 status=true 的节点（兼容权限仍可见于分配树）', () => {
    const tree = buildPermissionTree(false)
    const flatten = (nodes: ReturnType<typeof buildPermissionTree>): string[] =>
      nodes.flatMap((n) => [n.code, ...flatten(n.children)])
    const codes = flatten(tree)
    expect(codes).toContain('agent:menu')
    expect(codes).toContain('user:list') // 兼容权限 status=true，作为 legacy 分组保留
  })

  it('includeDisabled=true 包含停用与兼容节点', () => {
    const tree = buildPermissionTree(true)
    const flatten = (nodes: ReturnType<typeof buildPermissionTree>): string[] =>
      nodes.flatMap((n) => [n.code, ...flatten(n.children)])
    const codes = flatten(tree)
    expect(codes).toContain('user:list')
    expect(codes).toContain('agent:create')
  })

  it('按钮节点的 parent_id 指向所属菜单', () => {
    const tree = buildPermissionTree()
    const agentMenu = tree.find((n) => n.code === 'agent:menu')
    expect(agentMenu).toBeTruthy()
    const create = agentMenu!.children.find((c) => c.code === 'agent:create')
    expect(create?.parent_id).toBe(agentMenu!.id)
  })

  it('系统管理下挂载 7 个子菜单', () => {
    const tree = buildPermissionTree()
    const system = tree.find((n) => n.code === 'system:menu')
    expect(system?.children).toHaveLength(7)
  })

  it('同级节点按 sort 升序排列', () => {
    const tree = buildPermissionTree()
    const sorts = tree.map((n) => n.sort)
    expect(sorts).toEqual([...sorts].sort((a, b) => a - b))
  })
})

describe('buildMenuTree', () => {
  it('顶层菜单不含系统管理子项，系统管理作为容器', () => {
    const tree = buildMenuTree()
    expect(tree.map((n) => n.code)).toEqual([
      'dashboard:menu', 'agent:menu', 'model:menu', 'prompt:menu', 'knowledge:menu',
      'tool:menu', 'conversation:menu', 'analytics:menu', 'system:menu',
    ])
    const system = tree.find((n) => n.code === 'system:menu')
    expect(system?.children).toHaveLength(7)
  })
})

describe('演示角色权限', () => {
  it('admin 为超管通配符', () => {
    expect(MOCK_ROLE_PERMISSIONS.admin).toEqual(['*'])
  })

  it('operator 不含系统管理权限', () => {
    expect(MOCK_ROLE_PERMISSIONS.operator.some((c) => c.startsWith('system:'))).toBe(false)
    expect(MOCK_ROLE_PERMISSIONS.operator).toContain('agent:create')
  })

  it('viewer 只有菜单权限，没有写操作', () => {
    const viewer = MOCK_ROLE_PERMISSIONS.viewer
    expect(viewer.every((c) => c.endsWith(':menu'))).toBe(true)
    expect(viewer).not.toContain('agent:create')
  })
})
