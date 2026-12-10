/**
 * 路由 → 权限码映射（PRD 8.3）
 * 集中维护，避免页面与路由表散落字面量。
 */
export const ROUTE_PERMISSIONS: Record<string, string> = {
  '/': 'dashboard:menu',

  '/agents': 'agent:menu',
  '/agents/create': 'agent:create',
  '/agents/:id': 'agent:menu',
  '/agents/:id/edit': 'agent:update',
  '/agents/:id/test': 'agent:test',
  '/agents/:id/versions': 'agent:menu',
  '/agents/:id/monitor': 'agent:monitor:view',

  '/models': 'model:menu',
  '/models/create': 'model:create',
  '/models/:id/edit': 'model:update',
  '/models/:id/test': 'model:test',
  '/models/providers': 'model:provider:manage',

  '/prompts': 'prompt:menu',
  '/prompts/create': 'prompt:create',
  '/prompts/:id/edit': 'prompt:update',
  '/prompts/:id/versions': 'prompt:menu',

  '/knowledge': 'knowledge:menu',
  '/knowledge/create': 'knowledge:create',
  '/knowledge/:id': 'knowledge:menu',
  '/knowledge/:id/documents': 'knowledge:menu',
  '/knowledge/:id/segments': 'knowledge:menu',
  '/knowledge/:id/test': 'knowledge:retrieval:test',

  '/tools': 'tool:menu',
  '/tools/create': 'tool:create',
  '/tools/:id': 'tool:menu',

  '/conversations': 'conversation:menu',
  '/conversations/:id': 'conversation:menu',

  '/analytics': 'analytics:menu',
  '/analytics/costs': 'analytics:cost:view',
  '/analytics/evaluation': 'analytics:evaluation:view',

  '/system/users': 'system:user:menu',
  '/system/roles': 'system:role:menu',
  '/system/permissions': 'system:permission:menu',
  '/system/api-keys': 'system:apikey:menu',
  '/system/audit': 'system:audit:menu',
  '/system/alerts': 'system:alert:menu',
  '/system/settings': 'system:setting:menu',
}

/** 常用权限码常量 */
export const PERMISSION_CODES = {
  dashboard: 'dashboard:menu',
  systemMenu: 'system:menu',
  systemUserMenu: 'system:user:menu',
  systemRoleMenu: 'system:role:menu',
  systemPermissionMenu: 'system:permission:menu',
  agentCreate: 'agent:create',
  agentUpdate: 'agent:update',
  agentDelete: 'agent:delete',
  modelCreate: 'model:create',
  modelProviderManage: 'model:provider:manage',
  promptCreate: 'prompt:create',
  knowledgeCreate: 'knowledge:create',
  toolCreate: 'tool:create',
  userCreate: 'system:user:create',
  userAssignRole: 'system:user:assign-role',
  userDelete: 'system:user:delete',
  roleCreate: 'system:role:create',
  roleUpdate: 'system:role:update',
  roleDelete: 'system:role:delete',
  roleAssignPermission: 'system:role:assign-permission',
  permissionCreate: 'system:permission:create',
  permissionUpdate: 'system:permission:update',
  permissionDelete: 'system:permission:delete',
} as const
