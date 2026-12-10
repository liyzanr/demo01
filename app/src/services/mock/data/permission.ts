import type { MenuNode, PermissionNode, PermissionType } from '@/types/permission'

interface FlatPermission {
  id: number
  code: string
  name: string
  type: PermissionType
  parent: string | null
  path: string | null
  icon: string | null
  sort: number
  visible: boolean
  status: boolean
  legacy: boolean
}

interface MenuDef {
  code: string
  name: string
  path: string
  icon: string | null
  sort: number
  parent: string | null
}

/** 菜单权限（PRD 9.1） */
export const MENU_DEFS: MenuDef[] = [
  { code: 'dashboard:menu', name: '工作台', path: '/', icon: 'LayoutDashboard', sort: 10, parent: null },
  { code: 'agent:menu', name: 'Agent管理', path: '/agents', icon: 'Bot', sort: 20, parent: null },
  { code: 'model:menu', name: '模型管理', path: '/models', icon: 'Brain', sort: 30, parent: null },
  { code: 'prompt:menu', name: 'Prompt管理', path: '/prompts', icon: 'FileText', sort: 40, parent: null },
  { code: 'knowledge:menu', name: '知识库', path: '/knowledge', icon: 'Database', sort: 50, parent: null },
  { code: 'tool:menu', name: '工具管理', path: '/tools', icon: 'Wrench', sort: 60, parent: null },
  { code: 'conversation:menu', name: '对话日志', path: '/conversations', icon: 'MessageSquare', sort: 70, parent: null },
  { code: 'analytics:menu', name: '数据统计', path: '/analytics', icon: 'BarChart3', sort: 80, parent: null },
  { code: 'system:menu', name: '系统管理', path: '/system', icon: 'Settings', sort: 90, parent: null },
  { code: 'system:user:menu', name: '用户管理', path: '/system/users', icon: null, sort: 91, parent: 'system:menu' },
  { code: 'system:role:menu', name: '角色管理', path: '/system/roles', icon: null, sort: 92, parent: 'system:menu' },
  { code: 'system:permission:menu', name: '权限管理', path: '/system/permissions', icon: null, sort: 93, parent: 'system:menu' },
  { code: 'system:apikey:menu', name: 'API密钥', path: '/system/api-keys', icon: null, sort: 94, parent: 'system:menu' },
  { code: 'system:audit:menu', name: '审计日志', path: '/system/audit', icon: null, sort: 95, parent: 'system:menu' },
  { code: 'system:alert:menu', name: '告警规则', path: '/system/alerts', icon: null, sort: 96, parent: 'system:menu' },
  { code: 'system:setting:menu', name: '系统配置', path: '/system/settings', icon: null, sort: 97, parent: 'system:menu' },
]

/** 按钮权限（PRD 9.2）：[code, 父级菜单 code] */
export const BUTTON_DEFS: Array<[string, string]> = [
  ['agent:create', 'agent:menu'], ['agent:update', 'agent:menu'], ['agent:delete', 'agent:menu'],
  ['agent:start', 'agent:menu'], ['agent:stop', 'agent:menu'], ['agent:publish', 'agent:menu'],
  ['agent:rollback', 'agent:menu'], ['agent:test', 'agent:menu'], ['agent:monitor:view', 'agent:menu'],
  ['model:create', 'model:menu'], ['model:update', 'model:menu'], ['model:delete', 'model:menu'],
  ['model:provider:manage', 'model:menu'], ['model:test', 'model:menu'],
  ['prompt:create', 'prompt:menu'], ['prompt:update', 'prompt:menu'], ['prompt:delete', 'prompt:menu'],
  ['prompt:publish', 'prompt:menu'], ['prompt:rollback', 'prompt:menu'], ['prompt:test', 'prompt:menu'],
  ['knowledge:create', 'knowledge:menu'], ['knowledge:update', 'knowledge:menu'], ['knowledge:delete', 'knowledge:menu'],
  ['knowledge:upload', 'knowledge:menu'], ['knowledge:document:delete', 'knowledge:menu'],
  ['knowledge:document:retry', 'knowledge:menu'], ['knowledge:segment:manage', 'knowledge:menu'],
  ['knowledge:retrieval:test', 'knowledge:menu'],
  ['tool:create', 'tool:menu'], ['tool:update', 'tool:menu'], ['tool:delete', 'tool:menu'],
  ['tool:test', 'tool:menu'], ['tool:enable', 'tool:menu'],
  ['conversation:export', 'conversation:menu'], ['conversation:annotate', 'conversation:menu'],
  ['analytics:export', 'analytics:menu'], ['analytics:cost:view', 'analytics:menu'], ['analytics:evaluation:view', 'analytics:menu'],
  ['system:user:create', 'system:user:menu'], ['system:user:update', 'system:user:menu'],
  ['system:user:delete', 'system:user:menu'], ['system:user:assign-role', 'system:user:menu'],
  ['system:user:reset-password', 'system:user:menu'],
  ['system:role:create', 'system:role:menu'], ['system:role:update', 'system:role:menu'],
  ['system:role:delete', 'system:role:menu'], ['system:role:assign-permission', 'system:role:menu'],
  ['system:permission:create', 'system:permission:menu'], ['system:permission:update', 'system:permission:menu'],
  ['system:permission:delete', 'system:permission:menu'],
  ['system:apikey:create', 'system:apikey:menu'], ['system:apikey:update', 'system:apikey:menu'],
  ['system:apikey:delete', 'system:apikey:menu'],
  ['system:audit:view', 'system:audit:menu'], ['system:audit:export', 'system:audit:menu'],
  ['system:alert:create', 'system:alert:menu'], ['system:alert:update', 'system:alert:menu'],
  ['system:alert:delete', 'system:alert:menu'],
  ['system:setting:update', 'system:setting:menu'],
]

/** 旧版权限码：作为兼容权限保留（visible=false） */
export const LEGACY_CODES = [
  'user:list', 'user:create', 'user:update', 'user:delete', 'role:list', 'role:assign',
  'permission:list', 'agent:*', 'model:*', 'prompt:*', 'knowledge:*', 'tool:*',
]

const ACTION_LABELS: Record<string, string> = {
  create: '新建', update: '编辑', delete: '删除', start: '启动', stop: '停止',
  publish: '发布', rollback: '回滚', test: '测试', view: '查看', export: '导出',
  upload: '上传', retry: '重试', manage: '管理', annotate: '标注', enable: '启用',
  'assign-role': '分配角色', 'assign-permission': '分配权限', 'reset-password': '重置密码',
}

function buttonName(code: string): string {
  const parts = code.split(':')
  const action = parts[parts.length - 1]
  return ACTION_LABELS[action] || action
}

const STATUS_OVERRIDES = new Map<string, boolean>()

/** 更新 mock 权限启用状态（仅内存，刷新页面后重置） */
export function setMockPermissionStatus(code: string, status: boolean): void {
  STATUS_OVERRIDES.set(code, status)
}

/** 扁平权限清单 */
export function getFlatPermissions(): FlatPermission[] {
  const list: FlatPermission[] = []
  MENU_DEFS.forEach((menu, index) => {
    list.push({
      id: index + 1, code: menu.code, name: menu.name, type: 'menu', parent: menu.parent,
      path: menu.path, icon: menu.icon, sort: menu.sort, visible: true, status: true, legacy: false,
    })
  })
  BUTTON_DEFS.forEach(([code, parent], index) => {
    list.push({
      id: 101 + index, code, name: buttonName(code), type: 'button',
      parent, path: null, icon: null, sort: 100 + index, visible: true, status: true, legacy: false,
    })
  })
  LEGACY_CODES.forEach((code, index) => {
    list.push({
      id: 301 + index, code, name: code + '（兼容）', type: 'button', parent: null,
      path: null, icon: null, sort: 900 + index, visible: false, status: true, legacy: true,
    })
  })
  return list.map((p) => {
    const override = STATUS_OVERRIDES.get(p.code)
    return override === undefined ? p : { ...p, status: override }
  })
}

/** 组装 PermissionNode 树 */
export function buildPermissionTree(includeDisabled = false): PermissionNode[] {
  const flat = getFlatPermissions().filter((p) => includeDisabled || p.status)
  const nodes = new Map<string, PermissionNode>()
  for (const p of flat) {
    nodes.set(p.code, {
      id: p.id, code: p.code, name: p.name, type: p.type, parent_id: null,
      path: p.path, icon: p.icon, sort: p.sort, visible: p.visible, status: p.status,
      legacy: p.legacy, children: [],
    })
  }
  const roots: PermissionNode[] = []
  for (const p of flat) {
    const node = nodes.get(p.code)
    if (!node) continue
    const parent = p.parent ? nodes.get(p.parent) : undefined
    if (parent) {
      node.parent_id = parent.id
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const sortTree = (list: PermissionNode[]) => {
    list.sort((a, b) => a.sort - b.sort)
    list.forEach((n) => sortTree(n.children))
  }
  sortTree(roots)
  return roots
}

/** 组装菜单树 */
export function buildMenuTree(): MenuNode[] {
  const nodes = new Map<string, MenuNode>()
  MENU_DEFS.forEach((m, index) => {
    nodes.set(m.code, {
      id: index + 1, code: m.code, name: m.name, path: m.path,
      icon: m.icon, sort: m.sort, children: [],
    })
  })
  const roots: MenuNode[] = []
  for (const m of MENU_DEFS) {
    const node = nodes.get(m.code)
    if (!node) continue
    if (m.parent) nodes.get(m.parent)?.children.push(node)
    else roots.push(node)
  }
  const sortTree = (list: MenuNode[]) => {
    list.sort((a, b) => a.sort - b.sort)
    list.forEach((n) => sortTree(n.children))
  }
  sortTree(roots)
  return roots
}

/** 演示角色默认权限 */
export const MOCK_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ['*'],
  operator: [
    'dashboard:menu', 'agent:menu', 'prompt:menu', 'knowledge:menu', 'conversation:menu', 'analytics:menu',
    'agent:create', 'agent:update', 'agent:start', 'agent:stop', 'agent:test', 'agent:monitor:view',
    'prompt:create', 'prompt:update', 'prompt:publish', 'prompt:test',
    'knowledge:create', 'knowledge:update', 'knowledge:upload', 'knowledge:document:retry',
    'knowledge:segment:manage', 'knowledge:retrieval:test',
    'conversation:export', 'conversation:annotate',
    'analytics:export', 'analytics:cost:view', 'analytics:evaluation:view',
  ],
  viewer: [
    'dashboard:menu', 'agent:menu', 'model:menu', 'prompt:menu', 'knowledge:menu',
    'tool:menu', 'conversation:menu', 'analytics:menu',
  ],
}

export const MOCK_ROLE_DEFS = [
  { id: 1, code: 'admin', name: '超级管理员' },
  { id: 2, code: 'operator', name: '运营人员' },
  { id: 3, code: 'viewer', name: '只读访客' },
]
