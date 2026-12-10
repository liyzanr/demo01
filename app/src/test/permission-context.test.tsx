import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { PermissionProvider, usePermission } from '@/contexts/PermissionContext'
import { permissionMatches } from '@/utils/permission'

const mocks = vi.hoisted(() => ({
  isLoggedIn: vi.fn(),
  getMe: vi.fn(),
  getMenus: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('@/services/auth', () => ({ authService: mocks }))

function Probe() {
  const { user, menus, loading, hasPermission, hasAnyPermission } = usePermission()
  if (loading) return <p>loading</p>
  return (
    <div>
      <p data-testid="username">{user?.username ?? 'none'}</p>
      <p data-testid="menus">{menus.map((m) => m.code).join(',')}</p>
      <p data-testid="create">{String(hasPermission('agent:create'))}</p>
      <p data-testid="system">{String(hasPermission('system:user:menu'))}</p>
      <p data-testid="anyof">{String(hasAnyPermission(['model:create', 'agent:create']))}</p>
    </div>
  )
}

const menus = [
  { id: 1, code: 'dashboard:menu', name: '工作台', path: '/', icon: null, sort: 10, children: [] },
  { id: 2, code: 'agent:menu', name: 'Agent管理', path: '/agents', icon: null, sort: 20, children: [] },
]

describe('PermissionContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('加载当前用户与菜单', async () => {
    mocks.isLoggedIn.mockReturnValue(true)
    mocks.getMe.mockResolvedValue({
      id: 2, username: 'operator', email: 'o@example.com', is_superuser: false,
      roles: [{ id: 2, code: 'operator', name: '运营人员' }],
      permissions: ['dashboard:menu', 'agent:menu', 'agent:create'],
    })
    mocks.getMenus.mockResolvedValue(menus)

    render(<PermissionProvider><Probe /></PermissionProvider>)

    expect(screen.getByText('loading')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('username')).toHaveTextContent('operator'))
    expect(screen.getByTestId('menus')).toHaveTextContent('dashboard:menu,agent:menu')
    expect(screen.getByTestId('create')).toHaveTextContent('true')
    expect(screen.getByTestId('system')).toHaveTextContent('false')
    expect(screen.getByTestId('anyof')).toHaveTextContent('true')
  })

  it('超管 hasPermission 恒为 true', async () => {
    mocks.isLoggedIn.mockReturnValue(true)
    mocks.getMe.mockResolvedValue({
      id: 1, username: 'admin', email: 'a@example.com', is_superuser: true,
      roles: [{ id: 1, code: 'admin', name: '超级管理员' }], permissions: ['*'],
    })
    mocks.getMenus.mockResolvedValue(menus)

    render(<PermissionProvider><Probe /></PermissionProvider>)

    await waitFor(() => expect(screen.getByTestId('username')).toHaveTextContent('admin'))
    expect(screen.getByTestId('system')).toHaveTextContent('true')
  })

  it('通配符权限与后端算法一致', async () => {
    mocks.isLoggedIn.mockReturnValue(true)
    mocks.getMe.mockResolvedValue({
      id: 3, username: 'wn', email: 'w@example.com', is_superuser: false,
      roles: [], permissions: ['agent:*'],
    })
    mocks.getMenus.mockResolvedValue(menus)

    render(<PermissionProvider><Probe /></PermissionProvider>)

    await waitFor(() => expect(screen.getByTestId('create')).toHaveTextContent('true'))
    expect(permissionMatches('agent:*', 'agent:create')).toBe(true)
  })

  it('未登录时不请求接口', async () => {
    mocks.isLoggedIn.mockReturnValue(false)
    render(<PermissionProvider><Probe /></PermissionProvider>)
    await waitFor(() => expect(screen.getByTestId('username')).toHaveTextContent('none'))
    expect(mocks.getMe).not.toHaveBeenCalled()
  })

  it('接口失败时进入错误状态且不抛出', async () => {
    mocks.isLoggedIn.mockReturnValue(true)
    mocks.getMe.mockRejectedValue(new Error('网络错误'))
    mocks.getMenus.mockResolvedValue([])

    function ErrorProbe() {
      const { error, loading, user } = usePermission()
      if (loading) return <p>loading</p>
      return <p data-testid="error">{error ?? 'none'}|{String(user)}</p>
    }

    render(<PermissionProvider><ErrorProbe /></PermissionProvider>)
    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('网络错误|null'))
  })
})
