import type { LoginRequest, TokenResponse, CaptchaResponse } from '../api/auth'
import { tokenStorage } from '../api/client'
import type { CurrentUser, MenuNode } from '@/types/permission'
import { filterMenuTree } from '@/utils/permission'
import { MOCK_ROLE_DEFS, MOCK_ROLE_PERMISSIONS, buildMenuTree } from './data/permission'

const CURRENT_USER_KEY = 'mock_current_user'

/** 演示账号 → 角色映射：admin / operator / viewer，其他用户名默认运营人员 */
export function resolveMockRole(username: string): { code: string; isSuperuser: boolean } {
  const name = (username || '').toLowerCase()
  if (name === 'admin') return { code: 'admin', isSuperuser: true }
  if (name === 'viewer') return { code: 'viewer', isSuperuser: false }
  return { code: 'operator', isSuperuser: false }
}

function hashUserId(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return (hash % 100000) + 10
}

export function buildMockCurrentUser(username: string): CurrentUser {
  const { code, isSuperuser } = resolveMockRole(username)
  const role = MOCK_ROLE_DEFS.find((r) => r.code === code) || MOCK_ROLE_DEFS[2]
  return {
    // 用户 id 按用户名生成，避免同一角色的不同用户共享 id
    id: hashUserId(username || 'operator'),
    username: username || 'operator',
    email: `${username || 'operator'}@example.com`,
    is_superuser: isSuperuser,
    roles: [{ id: role.id, code: role.code, name: role.name }],
    permissions: isSuperuser ? ['*'] : [...(MOCK_ROLE_PERMISSIONS[code] || [])],
  }
}

export function readStoredMockUser(): CurrentUser | null {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY)
    if (!raw) return null
    return JSON.parse(raw) as CurrentUser
  } catch {
    return null
  }
}

function storeMockUser(user: CurrentUser): void {
  try {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
    localStorage.setItem(
      'user',
      JSON.stringify({ id: user.id, username: user.username, email: user.email, is_active: true }),
    )
  } catch {
    // 隐私模式下存储不可用时忽略
  }
}

/** Mock 菜单：按当前用户权限过滤整棵菜单树 */
export function getMockMenusFor(user: CurrentUser): MenuNode[] {
  const tree = buildMenuTree()
  if (user.is_superuser) return tree
  return filterMenuTree(tree, new Set(user.permissions))
}

// Mock 验证码（固定返回，前端自行生成图片）
export const mockAuthService = {
  async getCaptcha(): Promise<CaptchaResponse> {
    await new Promise((r) => setTimeout(r, 200))
    // 返回一个固定 key，mock 模式下登录时不校验验证码
    return { key: 'mock-captcha-key', image: '' }
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    await new Promise((r) => setTimeout(r, 800))
    if (!data.username || !data.password) throw new Error('请输入用户名和密码')
    const token = 'mock-token-' + Date.now()
    tokenStorage.set(token)
    storeMockUser(buildMockCurrentUser(data.username))
    return { access_token: token, token_type: 'bearer', expires_in: 1800 }
  },

  async getMe(): Promise<CurrentUser> {
    await new Promise((r) => setTimeout(r, 120))
    const stored = readStoredMockUser()
    if (stored) return stored
    // 老版本 mock 登录未写入角色信息时按运营人员兜底，绝不默认提权为超管
    const fallback = buildMockCurrentUser('operator')
    storeMockUser(fallback)
    return fallback
  },

  async getMenus(): Promise<MenuNode[]> {
    await new Promise((r) => setTimeout(r, 120))
    const user = await this.getMe()
    return getMockMenusFor(user)
  },

  logout() {
    tokenStorage.remove()
    localStorage.removeItem('user')
    localStorage.removeItem(CURRENT_USER_KEY)
  },

  isLoggedIn(): boolean {
    return !!tokenStorage.get()
  },
}
