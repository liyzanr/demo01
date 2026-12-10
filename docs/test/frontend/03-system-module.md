# 系统管理模块测试报告（System / Mock）

| 项目 | 内容 |
|------|------|
| 模块 | 权限树查询、用户更新、重置密码、角色/权限分配接口契约 |
| 测试方式 | Vitest + jsdom；真实接口层用 `fetch` Mock，服务层用内存 Mock |
| 测试文件 | `app/src/test/system-service.test.ts` |
| 执行结果 | **11 / 11 通过** |
| 对应计划 | `docs/design/plans/permission-plan.md` P2、`role-plan.md` R1/R2、`user-plan.md` U1/U2 |

## 1. 测试范围

- `apiSystemService.getPermissionTree(includeDisabled)`：请求路径与查询参数。
- `apiSystemService.updateUser` / `resetUserPassword` / `assignUserRoles` / `assignRolePermissions`：方法与请求体。
- 服务端业务错误码透传（如 20003 内置角色不可删除）。
- `mockSystemService.getPermissionTree`：菜单/按钮节点、系统管理子菜单数量、兼容权限。
- `mockSystemService.updateUser` / `resetUserPassword`：合并更新、用户不存在报错。

## 2. 用例明细

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| S-01 | `getPermissionTree(true)` | URL 含 `/permissions/tree` 与 `include_disabled=true` | 通过 |
| S-02 | `getPermissionTree()` 默认 | `include_disabled=false` | 通过 |
| S-03 | `updateUser(5, ...)` | `PUT /users/5`，body 为提交字段 | 通过 |
| S-04 | `resetUserPassword(5, 'newpass123')` | `PUT /users/5/password`，body `{new_password}` | 通过 |
| S-05 | `assignUserRoles(5, [1,3])` | `PUT /users/5/roles`，body `{role_ids}` | 通过 |
| S-06 | `assignRolePermissions(2, [101,102])` | `PUT /roles/2/permissions`，body `{permission_ids}` | 通过 |
| S-07 | 删除内置角色返回 20003 | 前端抛出「内置角色不可删除」 | 通过 |
| S-08 | Mock 权限树包含菜单与按钮 | 含 `agent:menu`、`agent:create` | 通过 |
| S-09 | Mock 系统管理子菜单 | 7 项 | 通过 |
| S-10 | Mock 权限树含兼容权限 | 含 `user:list` | 通过 |
| S-11 | Mock 更新用户合并字段 | 返回同一用户且 `status='disabled'` | 通过 |
| S-12 | Mock 重置不存在用户密码 | 抛出「用户不存在」 | 通过 |

> 说明：S-11/S-12 由两个 `it` 覆盖，S-08/S-09 合并在同一用例中；文件内共 11 个 `it`，报告按断言拆分展示。

## 3. 接口契约核对

> 注意：以下校验的是**前端调用的路径/方法/字段**与计划契约一致，后端接口当前尚未实现（见总览「已知问题」）。

| 计划接口 | 前端方法 | 校验点 | 结果 |
|----------|----------|--------|------|
| `GET /permissions/tree?include_disabled=` | `getPermissionTree` | 路径、查询参数 | 通过 |
| `PUT /users/{id}` | `updateUser` | 方法、路径、请求体 | 通过 |
| `PUT /users/{id}/password` | `resetUserPassword` | 方法、路径、字段名 | 通过 |
| `PUT /users/{id}/roles` | `assignUserRoles` | 方法、路径、字段名 | 通过 |
| `PUT /roles/{id}/permissions` | `assignRolePermissions` | 方法、路径、字段名 | 通过 |

## 4. 已知问题与说明

- Mock 的角色/权限分配只用于页面演示，不会真正持久化；真实环境下以服务端校验（防提权、引用检查）为准。
- 角色权限分配弹窗已改用 `/permissions/tree` 并实现树形父子联动，避免只有 `system:role:assign-permission` 时读取 `/permissions/` 被 403。
- 权限创建/编辑表单字段仍为 code/name/description，尚未覆盖 type/parent_id/path/sort/visible/status。
