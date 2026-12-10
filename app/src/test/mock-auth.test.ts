import { describe, it, expect, beforeEach } from 'vitest'
import {
  resolveMockRole,
  buildMockCurrentUser,
  getMockMenusFor,
  mockAuthService,
  readStoredMockUser,
} from '@/services/mock/auth'
import { tokenStorage } from '@/services/api/client'
import { buildMenuTree } from '@/services/mock/data/permission'

describe('resolveMockRole 演示账号映射', () => {
  it('admin 映射为超管', () => {
    expect(resolveMockRole('admin')).toEqual({ code: 'admin', isSuperuser: true })
  })

  it('operator 映射为运营人员', () => {
    expect(resolveMockRole('operator')).toEqual({ code: 'operator', isSuperuser: false })
  })

  it('viewer 映射为只读访客', () => {
    expect(resolveMockRole('viewer')).toEqual({ code: 'viewer', isSuperuser: false })
  })

  it('其他用户名默认运营人员', () => {
    expect(resolveMockRole('zhangsan').code).toBe('operator')
  })
})

describe('buildMockCurrentUser', () => {
  it('超管返回 ["*"]', () => {
    const user = buildMockCurrentUser('admin')
    expect(user.is_superuser).toBe(true)
    expect(user.permissions).toEqual(['*'])
    expect(user.roles[0].code).toBe('admin')
  })

  it('operator 权限不含 system:*', () => {
    const user = buildMockCurrentUser('operator')
    expect(user.is_superuser).toBe(false)
    expect(user.permissions.some((c) => c.startsWith('system:'))).toBe(false)
  })

  it('viewer 只有菜单权限', () => {
    const user = buildMockCurrentUser('viewer')
    expect(user.permissions.every((c) => c.endsWith(':menu'))).toBe(true)
  })
})

describe('getMockMenusFor 菜单过滤', () => {
  it('超管看到完整菜单树', () => {
    const menus = getMockMenusFor(buildMockCurrentUser('admin'))
    expect(menus).toHaveLength(buildMenuTree().length)
    expect(menus.some((m) => m.code === 'system:menu')).toBe(true)
  })

  it('operator 看不到系统管理', () => {
    const menus = getMockMenusFor(buildMockCurrentUser('operator'))
    expect(menus.map((m) => m.code)).toEqual([
      'dashboard:menu', 'agent:menu', 'prompt:menu',
      'knowledge:menu', 'conversation:menu', 'analytics:menu',
    ])
  })

  it('viewer 同样看不到系统管理', () => {
    const menus = getMockMenusFor(buildMockCurrentUser('viewer'))
    expect(menus.some((m) => m.code === 'system:menu')).toBe(false)
  })
})

describe('mockAuthService 登录 / 当前用户 / 菜单', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('登录后写入 token 与当前用户', async () => {
    const res = await mockAuthService.login({
      username: 'operator',
      password: '123456',
      captcha_key: 'k',
      captcha_code: 'ABCD',
    })
    expect(res.access_token).toContain('mock-token-')
    expect(res.expires_in).toBe(1800)
    expect(tokenStorage.get()).toBe(res.access_token)
    const user = readStoredMockUser()
    expect(user?.roles[0].code).toBe('operator')
  })

  it('getMe 返回登录时的用户', async () => {
    await mockAuthService.login({ username: 'viewer', password: 'x', captcha_key: 'k', captcha_code: 'x' })
    const me = await mockAuthService.getMe()
    expect(me.username).toBe('viewer')
    expect(me.permissions.every((c) => c.endsWith(':menu'))).toBe(true)
  })

  it('getMenus 与 getMe 使用同一用户权限', async () => {
    await mockAuthService.login({ username: 'operator', password: 'x', captcha_key: 'k', captcha_code: 'x' })
    const menus = await mockAuthService.getMenus()
    expect(menus.some((m) => m.code === 'system:menu')).toBe(false)
  })

  it('缺少用户名或密码时登录失败', async () => {
    await expect(
      mockAuthService.login({ username: '', password: '', captcha_key: 'k', captcha_code: 'x' }),
    ).rejects.toThrow('请输入用户名和密码')
  })

  it('logout 清除 token 与当前用户', async () => {
    await mockAuthService.login({ username: 'admin', password: 'x', captcha_key: 'k', captcha_code: 'x' })
    mockAuthService.logout()
    expect(tokenStorage.get()).toBeNull()
    expect(readStoredMockUser()).toBeNull()
    expect(mockAuthService.isLoggedIn()).toBe(false)
  })
})
