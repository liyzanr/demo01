import { API_BASE } from '../config'
import { apiClient, tokenStorage } from './client'
import type { CurrentUser, MenuNode } from '@/types/permission'

export interface LoginRequest {
  username: string
  password: string
  captcha_key: string
  captcha_code: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in?: number
}

export interface CaptchaResponse {
  key: string
  image: string // base64
}

const RAW_BASE = API_BASE

async function rawPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${RAW_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json()
  if (!res.ok || (json.code !== undefined && json.code !== 200 && json.code !== 0)) {
    throw new Error(json.message || '请求失败')
  }
  return json.data !== undefined ? json.data : json
}

async function rawGet<T>(path: string): Promise<T> {
  const res = await fetch(`${RAW_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.message || '请求失败')
  return json.data !== undefined ? json.data : json
}

export const apiAuthService = {
  async getCaptcha(): Promise<CaptchaResponse> {
    return rawGet<CaptchaResponse>('/captcha')
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    const result = await rawPost<TokenResponse>('/auth/login', data)
    tokenStorage.set(result.access_token)
    return result
  },

  /** 当前用户 + 角色 + 权限码 */
  async getMe(): Promise<CurrentUser> {
    return apiClient.get<CurrentUser>('/auth/me')
  },

  /** 当前用户可见菜单树 */
  async getMenus(): Promise<MenuNode[]> {
    return apiClient.get<MenuNode[]>('/auth/me/menus')
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout')
    } catch {
      // 服务端无状态，失败不影响本地登出
    } finally {
      tokenStorage.remove()
      localStorage.removeItem('user')
    }
  },

  isLoggedIn(): boolean {
    return !!tokenStorage.get()
  },
}
