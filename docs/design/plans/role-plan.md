# 角色模块（Role）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成角色 CRUD、角色-权限分配、祖先菜单自动补齐、内置角色保护与非超管防提权。

**Architecture:** 沿用 `src/modules/role` 五件套。`roles` 增加 `is_system`；`PUT /roles/{id}/permissions` 采用全量覆盖 + 祖先补齐；非超管只能编辑自身权限范围内的角色。前端角色页展示权限树并调用同一接口。

**Tech Stack:** FastAPI、Pydantic v2、SQLAlchemy 2.0 async、React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 5.3、6.1.1、6.2、6.3、7.3、8.3 节）

## Global Constraints

- 内置角色（`is_system=true`，至少 admin）不可删除、不可修改 `code`。
- 删除角色前检查 `user_roles` 引用，有引用返回 20002。
- 角色权限保存为全量覆盖；请求体是最终 `permission_ids`。
- 保存时自动补齐所有祖先菜单；按钮权限必须已有 `parent_id`。
- 非超管：目标角色现有权限与提交权限都必须能被自身权限覆盖；不能编辑 admin 角色。
- 计划不含实现代码。

## Review Focus

1. 全量覆盖是否会删掉操作者没有的权限或兼容权限。
2. 祖先菜单是否真的写入 `role_permissions`，而不是只在前端勾选。
3. 内置 admin 角色是否可被非超管编辑或删除。
4. 删除被用户引用的角色是否被服务层拦截。
5. 角色权限变更后，用户刷新是否能拿到新权限。

---

## 1. 概要设计

### 1.1 模块职责

- 角色 CRUD：编码唯一、内置角色保护、被引用检查。
- 权限分配：权限树勾选、全量覆盖、祖先补齐、兼容权限保留。
- 防提权：严格子集、内置角色限制、禁止自我修改。
- 前端：角色列表、创建/编辑、权限树弹窗、删除确认。

### 1.2 模块边界与依赖

| 依赖 | 说明 |
|------|------|
| `permission-plan.md` | 权限树、`permission_matches`、权限码错误码 |
| `data-migration-plan.md` | `roles.is_system` 字段与种子 |
| `user-plan.md` | 用户-角色引用检查 |
| `frontend-rbac-plan.md` | 按钮权限组件 |

### 1.3 文件结构

| 文件 | 责任 |
|------|------|
| `src/modules/role/model.py` | `is_system` 字段 |
| `src/modules/role/schema.py` | `RoleCreate/Update/Read`、`RoleAssignPermissions` |
| `src/modules/role/repository.py` | 角色查询、用户引用统计 |
| `src/modules/role/service.py` | CRUD、权限分配、祖先补齐、防提权 |
| `src/modules/role/api.py` | 路由与权限码 |
| `app/src/pages/system/Roles.tsx` | 角色管理页 |
| `app/src/services/api/system.ts` | 角色接口客户端 |

### 1.4 跨模块接口契约

| 接口 | 签名/返回 | 使用方 |
|------|-----------|--------|
| 分配权限 | `RoleService.assign_permissions(role_id: int, permission_ids: list[int], operator: User) -> RoleRead` | 角色页、用户页 |
| 角色范围校验 | `RoleService.ensure_roles_within_operator(operator: User, role_ids: list[int]) -> None` | user 分配角色 |
| 权限校验 | `PermissionService.validate_permission_ids(ids) -> list[Permission]` | role 分配权限 |
| 祖先展开 | `PermissionService.expand_ancestor_ids(ids) -> list[int]` | role 分配权限 |
| 权限匹配 | `permission_matches(owned, required) -> bool` | 防提权子集判断 |

---

## 2. 详细设计

### 2.1 用例清单

| 用例 | 参与者 | 目标 |
|------|--------|------|
| UC-R1 | 管理员 | 查询/创建/编辑角色 |
| UC-R2 | 管理员 | 给角色分配权限 |
| UC-R3 | 非超管管理员 | 在自身权限范围内管理角色 |
| UC-R4 | 管理员 | 删除角色 |

### 2.2 UC-R1 角色 CRUD

**接口**：

- `GET /api/v1/roles/`、`GET /roles/search`、`GET /roles/{id}`
- `POST /roles`、`PUT /roles/{id}`

**权限**：`system:role:menu`（读）、`system:role:create`、`system:role:update`。

**查询流程**：

```mermaid
sequenceDiagram
  participant B as 角色管理页
  participant A as RoleRouter
  participant S as RoleService
  participant R as RoleRepository
  participant D as DB
  B->>A: GET /roles/search?page=&page_size=&keyword=
  A->>A: 校验 system:role:menu
  A->>S: search(PageParams)
  S->>R: get_page(offset, limit, keyword)
  R->>D: SELECT roles + permissions
  S-->>A: PageResult[RoleRead]
  A-->>B: {code:200,data:{items,total,page,page_size}}
```

**规则**：

- `code` 唯一；重复返回 20005（角色编码已存在，需在实现前回写 PRD 15.1）。内置角色不可改 `code`。
- 删除/编辑内置角色需超管；内置角色名称是否允许修改由 PRD 14.2 决定（建议仅允许名称/描述/排序）。
- 列表返回权限数量、用户数量（可选）。
- `GET /roles/` 允许 any-of：`system:role:menu` **或** `system:user:assign-role`，保证只有“分配角色”权限的用户管理页也能加载角色。

```mermaid
sequenceDiagram
  participant B as 角色管理页
  participant A as RoleRouter
  participant P as require_permission
  participant S as RoleService
  participant R as Repository
  participant D as DB
  B->>A: POST/PUT /roles
  A->>P: 校验 system:role:create/update
  P-->>A: 放行/403
  A->>S: create/update(RoleCreate)
  S->>R: 校验 code 唯一/内置角色
  R->>D: SELECT/UPDATE
  alt 冲突或内置角色非法修改
    S-->>A: BizException(20003/20004)
  else 成功
    S-->>A: RoleRead
  end
  A-->>B: 结果
```

### 2.3 UC-R2 分配权限

**接口**：`PUT /api/v1/roles/{id}/permissions`

**权限**：`system:role:assign-permission`

**请求**：`{permission_ids: number[]}`。

**流程**：

1. 校验角色存在；内置 admin 角色仅超管可编辑。
2. 读取目标角色现有权限。
3. 非超管：现有权限与提交权限都必须能被自身权限覆盖；否则 403。
4. 校验提交的每个权限存在且 `status=true`；兼容权限通过 `visible=false` 分组展示，但仍必须 `status=true`。
5. 展开所有祖先菜单，合并进最终权限集合。
6. 全量覆盖：删除旧关联，写入新关联，事务内完成。
7. 返回更新后的角色（含权限）。

```mermaid
sequenceDiagram
  participant B as 角色管理页
  participant A as RoleRouter
  participant P as require_permission
  participant S as RoleService
  participant PS as PermissionService
  participant R as RoleRepository
  participant D as DB
  B->>A: PUT /roles/{id}/permissions {permission_ids}
  A->>P: 校验 system:role:assign-permission
  A->>S: assign_permissions(id, ids)
  S->>R: 读取角色 + 现有权限
  R->>D: SELECT role/permissions
  S->>S: 内置角色检查 + 非超管子集校验
  alt 越权/内置角色
    S-->>A: BizException(403/20003)
  end
  S->>PS: 校验权限存在/启用
  PS-->>S: 权限集合
  S->>PS: 展开祖先菜单
  PS-->>S: 最终 permission_ids
  S->>R: DELETE 旧关联 + INSERT 新关联
  R->>D: 事务提交
  S-->>A: RoleRead
  A-->>B: {code:200,data:...}
```

**兼容权限**：`visible=false` 的旧码在分配树中可见并保持勾选；用户未取消时保留。

### 2.4 UC-R3 防提权

**规则**（服务端）：

1. 仅超管可分配/回收 admin 角色（用户侧规则，见 user 计划）。
2. 非超管编辑角色：目标角色现有权限和提交权限都必须是自身权限的子集。
3. 非超管不能编辑内置 admin 角色。
4. 不能通过删除权限来削弱自己没有权限的角色（由规则 2 覆盖）。
5. 修改自己的角色被禁止（用户侧）。

```mermaid
sequenceDiagram
  participant M as 非超管管理员
  participant A as RoleRouter
  participant S as RoleService
  participant D as DB
  M->>A: PUT /roles/{id}/permissions
  A->>S: assign_permissions
  S->>D: 读取操作者权限 + 目标角色现有权限
  alt 目标角色含操作者没有的权限
    S-->>A: BizException(403)
  else 提交含操作者没有的权限
    S-->>A: BizException(403)
  else 内部 admin 角色
    S-->>A: BizException(403)
  else 合法
    S-->>A: 更新成功
  end
```

### 2.5 UC-R4 删除角色

**接口**：`DELETE /api/v1/roles/{id}`

**权限**：`system:role:delete`

**规则**：

- `is_system=true` → 20003。
- `user_roles` 存在引用 → 20002。
- 删除成功清理 `role_permissions`（CASCADE）。

```mermaid
sequenceDiagram
  participant B as 角色管理页
  participant A as RoleRouter
  participant S as RoleService
  participant R as RoleRepository
  participant D as DB
  B->>A: DELETE /roles/{id}
  A->>A: 校验 system:role:delete
  A->>S: delete(id)
  S->>R: 读取角色
  alt 内置角色
    S-->>A: BizException(20003)
  end
  S->>R: 统计 user_roles 引用
  alt 有引用
    S-->>A: BizException(20002)
  else 无引用
    S->>R: DELETE role
    R->>D: CASCADE role_permissions
    S-->>A: true
  end
  A-->>B: 结果
```

---

## 3. 接口契约汇总

| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| GET | `/roles/` | `system:role:menu` **或** `system:user:assign-role` | 角色列表（any-of） |
| GET | `/roles/search`、`/roles/{id}` | `system:role:menu` | 读 |
| POST | `/roles` | `system:role:create` | 新建 |
| PUT | `/roles/{id}` | `system:role:update` | 编辑 |
| DELETE | `/roles/{id}` | `system:role:delete` | 删除 |
| PUT | `/roles/{id}/permissions` | `system:role:assign-permission` | 全量覆盖分配 |

**RoleRead**：`id`、`code`、`name`、`description`、`is_system`、`permissions[]`、`user_count`（可选）。

---

## 4. 前端角色管理页设计

| 区域 | 内容 |
|------|------|
| 列表 | 角色编码、名称、描述、内置标记、权限数、用户数 |
| 操作 | 新建、编辑、分配权限、删除（二次确认） |
| 权限弹窗 | 权限树（默认启用项 + 兼容权限分组），勾选父级自动联动子级/祖先 |
| 防提权提示 | 非超管编辑超出范围时展示 403 文案 |
| 按钮控制 | 新建/编辑/删除/分配权限用 `<Permission>` 包裹 |

---

## 5. 实施任务

### Task R1: 角色模型与 CRUD

**Files:**
- Modify: `src/modules/role/model.py`、`schema.py`、`repository.py`、`service.py`、`api.py`
- Test: `test/test_role_crud.py`

- [ ] 编写测试：code 唯一（20005）、内置角色不可删除/改 code、被用户引用不可删除、仅 `system:user:assign-role` 可读取 `/roles/`。
- [ ] 运行测试，确认失败。
- [ ] 增加 `is_system` 字段与 CRUD 校验；`GET /roles/` 使用 any-of；接入权限码。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task R2: 分配权限与祖先补齐

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_role_assign.py`

- [ ] 编写测试：全量覆盖、祖先补齐、兼容权限保留、非法权限 ID、内置 admin 仅超管。
- [ ] 运行测试，确认失败。
- [ ] 实现分配逻辑与事务。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task R3: 防提权

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_escalation.py`

- [ ] 编写测试：非超管授予自身没有的权限/删除目标角色中自身没有的权限/编辑 admin 角色均 403。
- [ ] 运行测试，确认失败。
- [ ] 实现严格子集校验。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task R4: 角色管理页

**Files:**
- Modify: `app/src/pages/system/Roles.tsx`、`app/src/services/api/system.ts`、`app/src/services/mock/system.ts`
- Test: `npm.cmd run build` + 手工走查

- [ ] 接入 `is_system`、权限树、分配接口。
- [ ] 按钮接入 `<Permission>`，错误提示映射 20002/20003/403。
- [ ] 运行构建，确认通过。
- [ ] 手工验证 admin/operator/viewer 场景。
- [ ] 按用户指定消息提交。

---

## 6. 测试与验收

| 用例 | 断言 |
|------|------|
| 创建重复 code | 20005（角色编码已存在） |
| 仅 assign-role 权限读取 `/roles/` | 200，可加载角色列表 |
| 删除内置角色 | 20003 |
| 删除被用户引用角色 | 20002 |
| 分配权限 | 祖先菜单自动写入 |
| 兼容权限 | 保存后不丢失 |
| 停用权限 | 提交时拒绝（status=false） |
| 非超管越权授予 | 403 |
| 非超管删除自己没有的权限 | 403 |
| 非超管编辑 admin | 403 |

## 7. 风险

| 风险 | 应对 |
|------|------|
| 全量覆盖误删 | 严格子集 + 兼容权限保留 |
| 权限树父子联动不完整 | 后端祖先补齐为最终保障 |
| 内置角色识别 | `is_system` + code 双重判定 |
