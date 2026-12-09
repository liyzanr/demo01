# 用户模块（User）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成用户管理接口与页面：更新用户、重置密码、分配角色、删除保护，以及非超管的角色分配防提权。

**Architecture:** 沿用 `src/modules/user` 五件套。`PUT /users/{id}` 与 `PUT /users/{id}/password` 为新增接口；角色分配复用现有 `PUT /users/{id}/roles`，但增加防提权校验。前端用户页增加角色分配弹窗与按钮权限。

**Tech Stack:** FastAPI、Pydantic v2、SQLAlchemy 2.0 async、bcrypt、React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 5.3、7.2、8.3、15.1 节）

## Global Constraints

- 用户名、邮箱唯一；密码使用 bcrypt。
- `is_superuser` 仅超管可修改；任何用户不能修改自己的 `is_superuser`。
- 任何用户不能修改自己的角色。
- 非超管不能把权限超出自身的角色分配给别人；不能操作超管账号。
- 不能删除自己；不能删除最后一个超管。
- 不能取消最后一个超管的超管标记（10010）。
- 接口统一返回 `UserRead`，不返回 `hashed_password`。
- 计划不含实现代码。

## Review Focus

1. 非超管能否通过分配角色给自己提权。
2. 普通更新接口能否写入 `is_superuser`。
3. 删除最后一个超管或删除自己。
4. 重置密码是否泄露明文/哈希。
5. 分配角色时是否校验目标角色权限子集。

---

## 1. 概要设计

### 1.1 模块职责

- 用户查询/创建/更新/删除。
- 角色分配与查询。
- 重置密码。
- 防提权与删除保护。
- 前端用户页：列表、搜索、创建/编辑、角色分配、重置密码、删除。

### 1.2 模块边界与依赖

| 依赖 | 说明 |
|------|------|
| `role-plan.md` | 角色列表、权限子集判断 |
| `permission-plan.md` | 权限码与错误码 |
| `auth-plan.md` | 密码哈希工具、当前用户 |

### 1.3 文件结构

| 文件 | 责任 |
|------|------|
| `src/modules/user/schema.py` | `UserUpdate`、`ResetPasswordRequest` |
| `src/modules/user/service.py` | 更新、重置密码、角色分配、删除保护 |
| `src/modules/user/api.py` | `PUT /users/{id}`、`PUT /users/{id}/password` |
| `app/src/pages/system/Users.tsx` | 用户管理页 |
| `app/src/services/api/system.ts` | 用户接口客户端 |

### 1.4 跨模块接口契约

| 接口 | 签名/返回 | 使用方 |
|------|-----------|--------|
| 分配角色 | `UserService.assign_roles(user_id: int, role_ids: list[int], operator: User) -> UserWithRolesRead` | 用户页 |
| 重置密码 | `UserService.reset_password(user_id: int, new_password: str, operator: User) -> bool` | 用户页 |
| 删除用户 | `UserService.delete_user(user_id: int, operator: User) -> bool` | 用户页 |
| 角色范围校验 | `RoleService.ensure_roles_within_operator(operator: User, role_ids: list[int]) -> None` | 分配角色 |
| 当前用户 | `get_current_user() -> User` | 所有接口 |

---

## 2. 详细设计

### 2.1 用例清单

| 用例 | 参与者 | 目标 |
|------|--------|------|
| UC-U1 | 管理员 | 查询/搜索用户 |
| UC-U2 | 管理员 | 创建/更新用户 |
| UC-U3 | 管理员 | 给用户分配角色 |
| UC-U4 | 管理员 | 重置用户密码 |
| UC-U5 | 管理员 | 删除用户 |

### 2.2 UC-U1/U2 查询与更新

**接口**：`GET /users/search`、`GET /users/{id}`、`POST /users`、`PUT /users/{id}`。

**权限**：`system:user:menu`（读）、`system:user:create`、`system:user:update`。

**查询流程**：

```mermaid
sequenceDiagram
  participant B as 用户管理页
  participant A as UserRouter
  participant S as UserService
  participant R as UserRepository
  participant D as DB
  B->>A: GET /users/search?page=&page_size=&keyword=
  A->>A: 校验 system:user:menu
  A->>S: search(PageParams)
  S->>R: get_page(offset, limit, keyword)
  R->>D: SELECT users + roles
  R-->>S: items/total
  S-->>A: PageResult[UserRead]
  A-->>B: {code:200,data:{items,total,page,page_size}}
```

**更新规则**：

- 允许改 `username/email/is_active`；`is_superuser` 仅超管可改，且不能改自己。
- 若请求把 `is_superuser` 从 true 改为 false，且目标是最后一个超管 → 10010。
- 用户名/邮箱唯一冲突返回 10006/10007。
- 不允许通过普通更新修改 `hashed_password`；密码走重置接口。
- 非超管不能编辑超管账号。

```mermaid
sequenceDiagram
  participant B as 用户管理页
  participant A as UserRouter
  participant P as require_permission
  participant S as UserService
  participant R as UserRepository
  participant D as DB
  B->>A: PUT /users/{id}
  A->>P: system:user:update
  A->>S: update(id, UserUpdate, operator)
  S->>R: 读取目标用户
  alt 目标为超管且操作者非超管
    S-->>A: BizException(403)
  end
  alt 修改 is_superuser
    S->>S: 仅超管且非本人
  end
  S->>R: 唯一性校验 + UPDATE
  R->>D: UPDATE users
  S-->>A: UserRead
  A-->>B: 结果
```

### 2.3 UC-U3 分配角色

**接口**：`PUT /api/v1/users/{id}/roles`

**权限**：`system:user:assign-role`

**请求**：`{role_ids: number[]}`（全量覆盖）。

**规则**：

1. 目标用户存在；非超管不能操作超管账号。
2. 不能修改自己的角色（`id = 当前用户` → 403）。
3. 非超管不能分配 `admin` 角色。
4. 非超管分配的角色，其每一项权限都必须能被自身权限覆盖。
5. 角色 ID 必须存在。
6. 全量覆盖 `user_roles`，事务内完成。
7. 加载角色列表使用 `GET /roles/`；该接口 any-of 允许 `system:user:assign-role`，避免只有分配权限的用户管理页 403。

```mermaid
sequenceDiagram
  participant B as 用户管理页
  participant A as UserRouter
  participant P as require_permission
  participant S as UserService
  participant RS as RoleService
  participant D as DB
  B->>A: PUT /users/{id}/roles {role_ids}
  A->>P: system:user:assign-role
  A->>S: assign_roles(id, role_ids, operator)
  S->>D: 读取目标用户/操作者权限
  alt 自己 / 超管账号 / admin 角色
    S-->>A: BizException(403)
  end
  S->>RS: 校验角色存在 + 权限子集
  RS-->>S: 合法/越权
  alt 越权
    S-->>A: BizException(403)
  else 合法
    S->>D: DELETE 旧 user_roles + INSERT 新
    S-->>A: UserWithRolesRead
  end
  A-->>B: 结果
```

### 2.4 UC-U4 重置密码

**接口**：`PUT /api/v1/users/{id}/password`

**权限**：`system:user:reset-password`

**请求**：`{new_password: string}`。

**规则**：

- 仅超管可重置超管账号密码；非超管不能操作超管。
- 密码 bcrypt 哈希后写入，不返回哈希。
- 可选：要求新密码长度 ≥ 6。
- 本期不强制用户下次登录改密。

```mermaid
sequenceDiagram
  participant B as 用户管理页
  participant A as UserRouter
  participant S as UserService
  participant H as password_utils
  participant D as DB
  B->>A: PUT /users/{id}/password
  A->>A: 校验 system:user:reset-password
  A->>S: reset_password(id, new_password, operator)
  S->>D: 读取目标用户
  alt 越权
    S-->>A: BizException(403)
  else 合法
    S->>H: hash_password(new_password)
    H-->>S: bcrypt hash
    S->>D: UPDATE hashed_password
    S-->>A: true
  end
  A-->>B: 结果
```

### 2.5 UC-U5 删除用户

**接口**：`DELETE /api/v1/users/{id}`

**权限**：`system:user:delete`

**规则**：

1. 不能删除当前登录用户 → 10008。
2. 不能删除最后一个超管 → 10009。
3. 非超管不能删除超管账号 → 403。
4. 删除用户时 `user_roles` 级联清理。
5. 物理删除；PRD 14.5 确认后可改软删除。

```mermaid
sequenceDiagram
  participant B as 用户管理页
  participant A as UserRouter
  participant S as UserService
  participant D as DB
  B->>A: DELETE /users/{id}
  A->>A: 校验 system:user:delete
  A->>S: delete(id, operator)
  alt 删除自己
    S-->>A: BizException(10008)
  end
  S->>D: 统计超管数量 + 读取目标
  alt 目标为最后一个超管
    S-->>A: BizException(10009)
  end
  alt 非超管删除超管
    S-->>A: BizException(403)
  else 合法
    S->>D: DELETE user (user_roles CASCADE)
    S-->>A: true
  end
  A-->>B: 结果
```

---

## 3. 接口契约汇总

| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| GET | `/users/search`、`/users`、`/users/{id}` | `system:user:menu` | 读 |
| POST | `/users` | `system:user:create` | 新建 |
| PUT | `/users/{id}` | `system:user:update` | 更新（新增） |
| DELETE | `/users/{id}` | `system:user:delete` | 删除 |
| PUT | `/users/{id}/roles` | `system:user:assign-role` | 分配角色 |
| GET | `/users/{id}/roles` | `system:user:assign-role` | 查询角色 |
| PUT | `/users/{id}/password` | `system:user:reset-password` | 重置密码（新增） |

---

## 4. 前端用户管理页设计

| 区域 | 内容 |
|------|------|
| 列表 | 用户名、邮箱、状态、角色、超管标记、最后登录 |
| 搜索 | 用户名/邮箱关键词，分页 |
| 操作 | 新建、编辑、分配角色、重置密码、删除 |
| 角色弹窗 | 角色多选；非超管隐藏 admin 角色 |
| 删除确认 | 展示影响；禁止删除自己 |
| 按钮控制 | 各操作使用 `<Permission>` 包裹 |

---

## 5. 实施任务

### Task U1: 用户更新与重置密码

**Files:**
- Modify: `src/modules/user/schema.py`、`service.py`、`api.py`
- Test: `test/test_user_update.py`

- [ ] 编写测试：唯一性、is_superuser 保护、最后一个超管取消标记 10010、非超管编辑超管 403、重置密码哈希、响应不含哈希。
- [ ] 运行测试，确认失败。
- [ ] 实现 `UserUpdate`、重置密码接口与服务逻辑；接入权限码。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task U2: 角色分配与防提权

**Files:**
- Modify: `src/modules/user/service.py`
- Test: `test/test_user_roles.py`、`test/test_escalation.py`

- [ ] 编写测试：自己不可改角色、非超管不可分配 admin、越权角色 403、合法分配成功。
- [ ] 运行测试，确认失败。
- [ ] 实现严格子集校验与全量覆盖。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task U3: 删除保护

**Files:**
- Modify: `src/modules/user/service.py`
- Test: `test/test_user_delete.py`

- [ ] 编写测试：删除自己 10008、删除最后超管 10009、非超管删超管 403、正常删除成功。
- [ ] 运行测试，确认失败。
- [ ] 实现保护逻辑。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task U4: 用户管理页

**Files:**
- Modify: `app/src/pages/system/Users.tsx`、`app/src/services/api/system.ts`、`app/src/services/mock/system.ts`
- Test: `npm.cmd run build` + 手工走查

- [ ] 接入更新/重置密码/角色分配；按钮接入 `<Permission>`。
- [ ] 非超管隐藏 admin 角色与超管操作。
- [ ] 运行构建，确认通过。
- [ ] 手工验证 admin/operator/viewer 场景。
- [ ] 按用户指定消息提交。

---

## 6. 测试与验收

| 用例 | 断言 |
|------|------|
| 更新用户名重复 | 10006 |
| 更新邮箱重复 | 10007 |
| 修改 is_superuser | 仅超管且非本人 |
| 取消最后一个超管标记 | 10010 |
| 分配 admin 角色 | 非超管 403 |
| 修改自己角色 | 403 |
| 越权角色分配 | 403 |
| 重置密码 | 新密码可登录，响应无哈希 |
| 删除自己 | 10008 |
| 删除最后超管 | 10009 |

## 7. 风险

| 风险 | 应对 |
|------|------|
| `is_superuser` 通过普通更新泄漏 | 字段白名单 + 服务端校验 |
| 自我提权 | 自己角色禁止修改 + 子集校验 |
| 删除锁死系统 | 最后超管保护 |
| 前端隐藏不等于安全 | 服务端 403 覆盖 |
