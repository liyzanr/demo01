import { describe, it, expect, beforeEach, vi } from 'vitest'
import { apiSystemService } from '@/services/api/system'
import { mockSystemService } from '@/services/mock/system'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('apiSystemService RBAC 接口契约', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(jsonResponse({ code: 200, data: {} }))
    vi.stubGlobal('fetch', fetchMock)
  })

  it('getPermissionTree 携带 include_disabled 参数', async () => {
    await apiSystemService.getPermissionTree(true)
    const url = fetchMock.mock.calls[0][0] as string
    expect(url).toContain('/permissions/tree')
    expect(url).toContain('include_disabled=true')
  })

  it('getPermissionTree 默认不包含停用项', async () => {
    await apiSystemService.getPermissionTree()
    const url = fetchMock.mock.calls[0][0] as string
    expect(url).toContain('include_disabled=false')
  })

  it('updateUser 使用 PUT /users/{id}', async () => {
    await apiSystemService.updateUser(5, { email: 'a@b.com', is_active: false })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/users/5')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body)).toEqual({ email: 'a@b.com', is_active: false })
  })

  it('resetUserPassword 使用 PUT /users/{id}/password', async () => {
    await apiSystemService.resetUserPassword(5, 'newpass123')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/users/5/password')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body)).toEqual({ new_password: 'newpass123' })
  })

  it('assignUserRoles 使用 PUT /users/{id}/roles', async () => {
    await apiSystemService.assignUserRoles(5, [1, 3])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/users/5/roles')
    expect(JSON.parse(init.body)).toEqual({ role_ids: [1, 3] })
  })

  it('assignRolePermissions 使用 PUT /roles/{id}/permissions', async () => {
    await apiSystemService.assignRolePermissions(2, [101, 102])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/roles/2/permissions')
    expect(JSON.parse(init.body)).toEqual({ permission_ids: [101, 102] })
  })

  it('删除内置角色被服务端拒绝时抛出错误', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ code: 20003, message: '内置角色不可删除' }))
    await expect(apiSystemService.deleteRole(1)).rejects.toThrow('内置角色不可删除')
  })
})

describe('mockSystemService 权限树与用户操作', () => {
  it('getPermissionTree 返回菜单与按钮节点', async () => {
    const tree = await mockSystemService.getPermissionTree(false)
    const codes = tree.flatMap((n) => [n.code, ...n.children.map((c) => c.code)])
    expect(codes).toContain('agent:menu')
    expect(codes).toContain('agent:create')
    expect(tree.find((n) => n.code === 'system:menu')?.children).toHaveLength(7)
  })

  it('getPermissionTree(includeDisabled) 含停用与兼容节点', async () => {
    const tree = await mockSystemService.getPermissionTree(true)
    const codes = tree.flatMap((n) => [n.code, ...n.children.map((c) => c.code)])
    expect(codes).toContain('user:list')
  })

  it('updateUser 返回合并后的用户', async () => {
    const users = await mockSystemService.getUsers({ page: 1, pageSize: 1 })
    const target = users.data[0]
    const updated = await mockSystemService.updateUser(target.id, { status: 'disabled' })
    expect(updated.id).toBe(target.id)
    expect(updated.status).toBe('disabled')
  })

  it('resetUserPassword 对不存在的用户报错', async () => {
    await expect(mockSystemService.resetUserPassword('not-exist', 'x')).rejects.toThrow('用户不存在')
  })
})
