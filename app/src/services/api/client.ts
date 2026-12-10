import { API_BASE } from '../config'

// Token 管理
export const tokenStorage = {
  get: () => localStorage.getItem('access_token'),
  set: (token: string) => localStorage.setItem('access_token', token),
  remove: () => localStorage.removeItem('access_token'),
}

/** 统一 API 错误：携带 HTTP 状态与业务 code，便于页面区分 401/403/业务错误 */
export class ApiError extends Error {
  status: number
  code?: number

  constructor(message: string, status: number, code?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function redirectToLogin(): void {
  if (typeof window !== 'undefined') {
    window.location.href = '/login'
  }
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = tokenStorage.get()
    if (token) headers['Authorization'] = `Bearer ${token}`
    return headers
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    // 401：清除 token 并跳转登录
    if (res.status === 401) {
      tokenStorage.remove()
      // 测试环境不做整页跳转，交由调用方断言
      if (import.meta.env.MODE !== 'test') redirectToLogin()
      throw new ApiError('未登录或 token 已过期', 401, 401)
    }
    // 403：无权限，交由页面提示，不跳转
    if (res.status === 403) {
      let message = '无权限执行该操作'
      try {
        const body = await res.json()
        if (body?.message) message = body.message
      } catch {
        // 忽略非 JSON 响应
      }
      throw new ApiError(message, 403, 403)
    }
    if (!res.ok) throw new ApiError(`API Error: ${res.status}`, res.status)
    const json = await res.json()
    // 后端 BizException 可能以 HTTP 200 + code=401/403 返回，同样按认证/授权错误处理
    if (json.code === 401) {
      tokenStorage.remove()
      if (import.meta.env.MODE !== 'test') redirectToLogin()
      throw new ApiError(json.message || '未登录或 token 已过期', 401, 401)
    }
    if (json.code === 403) {
      throw new ApiError(json.message || '无权限执行该操作', 403, 403)
    }
    // 其它业务错误码
    if (json.code !== undefined && json.code !== 200 && json.code !== 0) {
      throw new ApiError(json.message || '请求失败', res.status, json.code)
    }
    return json.data !== undefined ? json.data : json
  }

  async get<T>(path: string, options?: { params?: Record<string, unknown> }): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`)
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value))
        }
      })
    }
    const res = await fetch(url.toString(), { headers: this.getHeaders() })
    return this.handleResponse<T>(res)
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    const isFormData = body instanceof FormData
    const headers = this.getHeaders()
    if (isFormData) delete headers['Content-Type'] // let browser set multipart boundary
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async delete<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })
    return this.handleResponse<T>(res)
  }
}

export const apiClient = new ApiClient(API_BASE)
