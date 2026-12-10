import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Permission from '@/components/Permission'
import PermissionGuard from '@/components/PermissionGuard'
import { PermissionProvider } from '@/contexts/PermissionContext'

const mocks = vi.hoisted(() => ({
  isLoggedIn: vi.fn(),
  getMe: vi.fn(),
  getMenus: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('@/services/auth', () => ({ authService: mocks }))

function withUser(permissions: string[], isSuperuser = false) {
  mocks.isLoggedIn.mockReturnValue(true)
  mocks.getMe.mockResolvedValue({
    id: 1, username: 'tester', email: 't@example.com', is_superuser: isSuperuser,
    roles: [], permissions,
  })
  mocks.getMenus.mockResolvedValue([])
}

describe('Permission 按钮级权限组件', () => {
  beforeEach(() => vi.clearAllMocks())

  it('有权限时渲染子元素', async () => {
    withUser(['system:user:create'])
    render(
      <PermissionProvider>
        <Permission code="system:user:create"><button>新建用户</button></Permission>
      </PermissionProvider>,
    )
    expect(await screen.findByText('新建用户')).toBeInTheDocument()
  })

  it('无权限时默认不渲染', async () => {
    withUser(['system:user:menu'])
    render(
      <PermissionProvider>
        <Permission code="system:user:create"><button>新建用户</button></Permission>
      </PermissionProvider>,
    )
    await waitFor(() => expect(screen.queryByText('新建用户')).not.toBeInTheDocument())
  })

  it('mode=disable 时保留元素但禁用交互', async () => {
    withUser(['system:user:menu'])
    render(
      <PermissionProvider>
        <Permission code="system:user:create" mode="disable"><button>新建用户</button></Permission>
      </PermissionProvider>,
    )
    const button = await screen.findByText('新建用户')
    expect(button.closest('[aria-disabled="true"]')).toBeTruthy()
  })

  it('数组权限按 any-of 放行', async () => {
    withUser(['agent:update'])
    render(
      <PermissionProvider>
        <Permission code={['agent:create', 'agent:update']}><button>操作</button></Permission>
      </PermissionProvider>,
    )
    expect(await screen.findByText('操作')).toBeInTheDocument()
  })

  it('通配符权限可放行具体按钮', async () => {
    withUser(['agent:*'])
    render(
      <PermissionProvider>
        <Permission code="agent:delete"><button>删除</button></Permission>
      </PermissionProvider>,
    )
    expect(await screen.findByText('删除')).toBeInTheDocument()
  })
})

describe('PermissionGuard 路由守卫', () => {
  beforeEach(() => vi.clearAllMocks())

  it('有权限时渲染页面', async () => {
    withUser(['system:user:menu'])
    render(
      <MemoryRouter initialEntries={['/users']}>
        <PermissionProvider>
          <Routes>
            <Route path="/users" element={<PermissionGuard code="system:user:menu"><p>用户页</p></PermissionGuard>} />
            <Route path="/403" element={<p>无权限页</p>} />
          </Routes>
        </PermissionProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText('用户页')).toBeInTheDocument()
  })

  it('无权限时重定向 /403', async () => {
    withUser(['dashboard:menu'])
    render(
      <MemoryRouter initialEntries={['/users']}>
        <PermissionProvider>
          <Routes>
            <Route path="/users" element={<PermissionGuard code="system:user:menu"><p>用户页</p></PermissionGuard>} />
            <Route path="/403" element={<p>无权限页</p>} />
          </Routes>
        </PermissionProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText('无权限页')).toBeInTheDocument()
    expect(screen.queryByText('用户页')).not.toBeInTheDocument()
  })

  it('未登录时重定向登录页', async () => {
    mocks.isLoggedIn.mockReturnValue(true)
    mocks.getMe.mockResolvedValue(null)
    mocks.getMenus.mockResolvedValue([])
    render(
      <MemoryRouter initialEntries={['/users']}>
        <PermissionProvider>
          <Routes>
            <Route path="/users" element={<PermissionGuard><p>用户页</p></PermissionGuard>} />
            <Route path="/login" element={<p>登录页</p>} />
          </Routes>
        </PermissionProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText('登录页')).toBeInTheDocument()
  })

  it('超管不受权限码限制', async () => {
    withUser(['*'], true)
    render(
      <MemoryRouter initialEntries={['/users']}>
        <PermissionProvider>
          <Routes>
            <Route path="/users" element={<PermissionGuard code="system:user:menu"><p>用户页</p></PermissionGuard>} />
          </Routes>
        </PermissionProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText('用户页')).toBeInTheDocument()
  })
})
