import { describe, it, expect, beforeEach, vi } from 'vitest'
import { apiClient, tokenStorage, ApiError } from '@/services/api/client'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('ApiClient 响应处理', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('成功响应自动解包 data 字段', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 200, message: 'success', data: { id: 1 } })))
    const data = await apiClient.get<{ id: number }>('/users/1')
    expect(data).toEqual({ id: 1 })
  })

  it('请求头自动携带 Bearer token', async () => {
    tokenStorage.set('abc-token')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ code: 200, data: true }))
    vi.stubGlobal('fetch', fetchMock)
    await apiClient.get('/auth/me')
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers.Authorization).toBe('Bearer abc-token')
  })

  it('业务错误码抛出 ApiError 并保留 code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 10003, message: '用户名或密码错误' })))
    await expect(apiClient.post('/auth/login', {})).rejects.toMatchObject({
      name: 'ApiError',
      status: 200,
      code: 10003,
      message: '用户名或密码错误',
    })
  })

  it('HTTP 403 抛出无权限错误且不跳转', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 403, message: '无权限执行该操作' }, 403)))
    const error = await apiClient.get('/agents').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    const apiError = error as ApiError
    expect(apiError.status).toBe(403)
    expect(apiError.code).toBe(403)
    expect(apiError.message).toBe('无权限执行该操作')
  })

  it('HTTP 200 + 业务码 401 视为会话失效并清除 token', async () => {
    tokenStorage.set('expired-token')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 401, message: '未登录或 token 已过期' })))
    const error = await apiClient.get('/auth/me').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect(tokenStorage.get()).toBeNull()
  })

  it('HTTP 200 + 业务码 403 抛出 403 ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 403, message: '无权限执行该操作' })))
    const error = await apiClient.get('/agents').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(403)
  })

  it('HTTP 401 清除 token 并抛出 401', async () => {
    tokenStorage.set('expired-token')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ code: 401 }, 401)))
    const error = await apiClient.get('/auth/me').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect(tokenStorage.get()).toBeNull()
  })

  it('GET 自动拼接 query 参数', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ code: 200, data: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await apiClient.get('/permissions/tree', { params: { include_disabled: true, empty: undefined } })
    const url = fetchMock.mock.calls[0][0] as string
    expect(url).toContain('include_disabled=true')
    expect(url).not.toContain('empty=')
  })
})
