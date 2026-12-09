# 权限模块（Permission & Authorization）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立菜单/按钮/接口统一的权限模型、权限树与权限管理接口，并落地服务端 `require_permission` 鉴权与路由覆盖检查。

**Architecture:** `permissions` 表扩展为树形统一权限表（`type` 区分 menu/button/api）。后端新增 `src/core/permissions.py` 提供匹配函数与 FastAPI 依赖；所有业务路由声明权限码。前端权限管理页通过 `GET /permissions/tree?include_disabled=true` 维护菜单与按钮。

**Tech Stack:** FastAPI、Pydantic v2、SQLAlchemy 2.0 async、Alembic、React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 5、6.1、6.3、7.4、7.5、9、15.1 节）

## Global Constraints

- 权限码格式 `^[a-z0-9-]+(?::[a-z0-9-]+)+$`；旧通配符码作为兼容权限保留。
- 匹配规则：`*` 全放行；`prefix:*` 前缀匹配；否则精确匹配；后端与前端算法必须一致。
- 菜单树：`type=menu AND status=true AND visible=true`；分配树默认只看启用项；管理页可 `include_disabled=true`。
- 除公开/登录即可白名单外，所有路由必须声明权限码；路由覆盖检查失败即视为测试失败。
- 删除权限前检查子级与角色引用；`parent_id` 不得指向自身或后代。
- 计划不含实现代码。

## Review Focus

1. `GET /permissions/tree` 与 `/permissions/` 是否注册在 `/{permission_id}` 之前，避免 422。
2. `require_permission` 是否排除 `status=false` 权限并支持 `prefix:*`。
3. 角色分配树是否需要看到停用/兼容权限，避免全量覆盖丢失。
4. 删除权限/菜单的引用检查与父级循环校验。
5. 所有现有路由是否都已接入权限码，覆盖检查是否真的遍历 `app.routes`。

---

## 1. 概要设计

### 1.1 模块职责

- 权限数据模型：菜单、按钮、接口权限统一树。
- 权限树查询：角色分配视图（默认启用）与权限管理视图（含停用）。
- 权限 CRUD：编码唯一、菜单路径必填、父级类型/循环校验。
- 授权内核：`permission_matches`、`require_permission`、公开/登录白名单。
- 路由覆盖：启动或测试时遍历路由，确保每个路由已声明权限码。
- 错误码：统一 `src/core/error_codes.py`，整改现有冲突。
- 前端：权限管理页（树形表格、菜单/按钮编辑、停用启用）。

### 1.2 模块边界与依赖

| 依赖 | 说明 |
|------|------|
| `data-migration-plan.md` | 提供 `permissions` 新字段、索引、旧码映射 |
| `auth-plan.md` | 使用 `get_current_user`；菜单接口复用 `PermissionService` |
| `role-plan.md` / `user-plan.md` | 复用权限树与匹配语义 |
| 前端 `frontend-rbac-plan.md` | 前端权限上下文与按钮组件 |

### 1.3 文件结构

| 文件 | 责任 |
|------|------|
| `src/core/permissions.py` | `permission_matches`、`require_permission`、白名单常量 |
| `src/core/error_codes.py` | 全局错误码常量 |
| `src/modules/permission/model.py` | 权限 ORM 字段 |
| `src/modules/permission/schema.py` | `PermissionCreate/Update/Read/TreeNode` |
| `src/modules/permission/repository.py` | 树查询、引用/子级检查 |
| `src/modules/permission/service.py` | 权限 CRUD、树组装、旧码兼容 |
| `src/modules/permission/api.py` | `/permissions/tree`、CRUD、列表/搜索 |
| `src/modules/*/api.py` | 各业务路由接入 `require_permission` |
| `app/src/pages/system/Permissions.tsx` | 权限树管理页 |
| `app/src/services/api/system.ts` | 权限树与 CRUD 客户端 |

### 1.4 跨模块接口契约

| 接口 | 签名/返回 | 使用方 |
|------|-----------|--------|
| 匹配函数 | `permission_matches(owned: str, required: str) -> bool` | auth 菜单、role/user 防提权、前端同构实现 |
| 鉴权依赖 | `require_permission(*codes: str)` | 所有业务路由 |
| 用户权限码 | `PermissionService.get_user_permission_codes(user: User) -> set[str]` | auth `/auth/me` |
| 用户菜单树 | `PermissionService.get_user_menu_tree(user: User) -> list[MenuNode]` | auth `/auth/me/menus` |
| 权限树 | `PermissionService.get_tree(include_disabled: bool) -> list[PermissionNode]` | 权限管理页、角色分配页 |
| 祖先展开 | `PermissionService.expand_ancestor_ids(ids: list[int]) -> list[int]` | role 分配权限 |
| 权限校验 | `PermissionService.validate_permission_ids(ids: list[int]) -> list[Permission]` | role 分配权限 |

---

## 2. 详细设计

### 2.1 用例清单

| 用例 | 参与者 | 目标 |
|------|--------|------|
| UC-P1 | 管理员 / 角色管理员 | 查询权限树（启用/全部） |
| UC-P2 | 管理员 | 新建菜单/按钮/接口权限 |
| UC-P3 | 管理员 | 编辑权限（名称、路径、排序、状态、父级） |
| UC-P4 | 管理员 | 删除权限（含引用检查） |
| UC-P5 | 任意业务请求 | 后端权限校验（含超管/通配符/any-of） |
| UC-P6 | 开发者/CI | 路由覆盖检查 |

### 2.2 UC-P1 权限树查询

**接口**：`GET /api/v1/permissions/tree?include_disabled=false`

**权限**：`system:permission:menu` 或 `system:role:assign-permission`；`include_disabled=true` 仅 `system:permission:menu`。

**响应节点**：`{id, code, name, type, parent_id, path, icon, sort, visible, status, legacy, children[]}`。

**规则**：

- 默认 `status=true`；`include_disabled=true` 返回全部状态。
- 兼容权限（`visible=false` 的旧码）标记 `legacy=true`，放在“兼容权限”分组。
- 按 `sort` 升序，`parent_id` 组装树；孤儿节点不返回。
- 角色分配与权限管理共用同一接口，通过参数区分。

```mermaid
sequenceDiagram
  participant B as 权限管理页/角色管理页
  participant C as ApiClient
  participant A as PermissionRouter
  participant P as require_permission
  participant S as PermissionService
  participant D as DB
  B->>C: GET /permissions/tree?include_disabled=...
  C->>A: Bearer token
  A->>P: 校验 permission:menu 或 role:assign-permission
  P-->>A: 放行 / 403
  A->>S: get_tree(include_disabled)
  S->>D: SELECT permissions ORDER BY sort
  S->>S: 组装树 + legacy 标记
  S-->>A: TreeNode[]
  A-->>C: {code:200,data:[...]}
```

### 2.3 UC-P2 新建权限

**接口**：`POST /api/v1/permissions`

**权限**：`system:permission:create`

**请求字段**：`code`、`name`、`type`、`parent_id`、`path`、`icon`、`sort`、`visible`、`status`、`description`、`api_method`、`api_path`。

**校验**：

1. `code` 唯一，格式合法（兼容码除外）。
2. `type=menu` 时 `path` 必填，且以 `/` 开头。
3. `type=button/api` 时 `parent_id` 必填，且父级必须是 `type=menu`。
4. `parent_id` 存在，不能指向自身/后代。
5. 菜单 `path` 在同一父级下不重复。

```mermaid
sequenceDiagram
  participant B as 权限管理页
  participant A as PermissionRouter
  participant P as require_permission
  participant S as PermissionService
  participant R as Repository
  participant D as DB
  B->>A: POST /permissions
  A->>P: 校验 system:permission:create
  A->>S: create(PermissionCreate)
  S->>R: 查询 code 是否存在
  R->>D: SELECT ...
  S->>S: 校验 type/path/parent/循环
  alt 校验失败
    S-->>A: BizException(30003/30005/30006/30007)
  else 通过
    S->>R: INSERT
    R->>D: INSERT permission
    S-->>A: PermissionRead
  end
  A-->>B: {code:200,data:...}
```

### 2.4 UC-P3 编辑权限

**接口**：`PUT /api/v1/permissions/{id}`

**权限**：`system:permission:update`

**规则**：

- 允许改名称、路径、图标、排序、可见、状态、父级；`code` 默认不可改（兼容权限更不可改）。
- 父级变更需重新校验类型与循环；菜单改父级时，子级随之移动。
- 停用权限：从菜单树与 `/auth/me` 消失，后端鉴权拒绝；权限管理页仍可见。
- 内置系统菜单的 `code` 禁止修改（见 PRD 14.2）。

```mermaid
sequenceDiagram
  participant B as 权限管理页
  participant A as PermissionRouter
  participant S as PermissionService
  participant R as Repository
  participant D as DB
  B->>A: PUT /permissions/{id}
  A->>A: 校验 system:permission:update
  A->>S: update(id, PermissionUpdate)
  S->>R: 读取当前权限
  R->>D: SELECT permission
  S->>S: 校验父级/循环/path
  alt 非法
    S-->>A: BizException(30005/30006/30007)
  else 合法
    S->>R: UPDATE
    R->>D: UPDATE permission
    S-->>A: PermissionRead
  end
  A-->>B: 结果
```

### 2.5 UC-P4 删除权限

**接口**：`DELETE /api/v1/permissions/{id}`

**权限**：`system:permission:delete`

**规则**：

1. 存在子权限 → 30004。
2. 被 `role_permissions` 引用 → 30002。
3. 删除成功清理自身；兼容权限可删除，但需提示影响。

```mermaid
sequenceDiagram
  participant B as 权限管理页
  participant A as PermissionRouter
  participant S as PermissionService
  participant R as Repository
  participant D as DB
  B->>A: DELETE /permissions/{id}
  A->>A: 校验 system:permission:delete
  A->>S: delete(id)
  S->>R: 统计子权限
  R->>D: SELECT COUNT(*) WHERE parent_id=?
  alt 有子级
    S-->>A: BizException(30004)
  else 无子级
    S->>R: 统计角色引用
    R->>D: SELECT COUNT(*) FROM role_permissions
    alt 被引用
      S-->>A: BizException(30002)
    else 未引用
      S->>R: DELETE
      R->>D: DELETE permission
      S-->>A: true
    end
  end
  A-->>B: 结果
```

### 2.6 UC-P5 后端权限校验

**依赖**：`require_permission(*codes)`。

**流程**：

1. `get_current_user` 解析 JWT，加载用户、角色、权限（`status=true`）。
2. 超管直接放行。
3. 使用 `permission_matches` 对每个已拥有权限与每个所需权限做匹配；任一命中放行。
4. 未命中抛 `BizException(403)`。

**白名单**：

- 公开：`POST /auth/login`、`GET/POST /captcha`、`GET /health`、`GET /docs`、`GET /openapi.json`（`/docs`、`/openapi.json` 仅开发环境公开，生产需关闭或保护）。
- 登录即可：`GET /auth/me`、`GET /auth/me/menus`、`POST /auth/logout`、`GET /users/me`。

```mermaid
sequenceDiagram
  participant C as ApiClient
  participant R as Router
  participant U as get_current_user
  participant P as require_permission
  participant D as DB
  C->>R: 请求 + Bearer
  R->>U: 解析 token
  U->>D: 加载 user + roles + permissions(status=true)
  U-->>R: User
  R->>P: required codes
  alt is_superuser
    P-->>R: 放行
  else 任一匹配
    P-->>R: 放行
  else 无匹配
    P-->>R: BizException(403)
  end
```

### 2.7 UC-P6 路由覆盖检查

**目标**：防止新增路由忘记声明权限码。

**规则**：

- 遍历 `app.routes`，读取路由装饰器上挂载的权限码（依赖或元数据）。
- 公开/登录白名单除外；其余路由必须声明。
- 缺失时：测试失败（推荐）或启动失败（开发环境）。
- 白名单集中定义在 `src/core/permissions.py`。

```mermaid
sequenceDiagram
  participant T as pytest / 启动检查
  participant APP as FastAPI app
  participant WL as 白名单
  T->>APP: 遍历 app.routes
  loop 每个 route
    T->>WL: 是否公开/登录即可
    WL-->>T: 是/否
    alt 白名单
      T->>T: 跳过
    else 非白名单
      T->>APP: 读取路由权限声明
      alt 未声明
        T-->>T: 测试失败并列出路由
      end
    end
  end
```

---

## 3. 接口契约汇总

| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| GET | `/permissions/tree` | `system:permission:menu` 或 `system:role:assign-permission` | `include_disabled` 仅前者可用 |
| GET | `/permissions/` | `system:permission:menu` | 列表兼容 |
| GET | `/permissions/search` | `system:permission:menu` | 分页搜索 |
| GET | `/permissions/{id}` | `system:permission:menu` | 详情 |
| POST | `/permissions` | `system:permission:create` | 新建 |
| PUT | `/permissions/{id}` | `system:permission:update` | 编辑 |
| DELETE | `/permissions/{id}` | `system:permission:delete` | 删除 |

**PermissionRead / TreeNode**：`id`、`code`、`name`、`type`、`parent_id`、`path`、`icon`、`sort`、`visible`、`status`、`legacy`、`description`、`api_method`、`api_path`、`children[]`。

---

## 4. 前端权限管理页设计

| 区域 | 内容 |
|------|------|
| 左侧树 | 按模块分组；菜单节点展开，按钮节点缩进；显示启用/停用/兼容标签 |
| 右侧表单 | 新建/编辑：类型、编码（新建可填，编辑只读）、名称、父级、路径、图标、排序、可见、启用 |
| 工具栏 | 新建菜单、新建按钮、显示停用项（`include_disabled=true`）、刷新 |
| 操作 | 编辑、启用/停用、删除（二次确认，展示影响：子级/角色引用） |
| 校验提示 | 30003/30005/30006/30007 对应文案 |

页面不自行推断权限，按钮分别用 `system:permission:create`、`system:permission:update`、`system:permission:delete` 控制；不要使用 `system:permission:*` 作为 required code（匹配算法只支持“已拥有权限”一侧的通配符）。

---

## 5. 实施任务

### Task P1: 匹配函数与错误码

**Files:**
- Create: `src/core/permissions.py`、`src/core/error_codes.py`
- Test: `test/test_permission_match.py`、`test/test_error_codes.py`

**Interfaces:**
- Produces: `permission_matches(owned, required)`、`require_permission(*codes)`、错误码常量。

- [ ] 编写测试：`*`、`agent:*`、精确匹配、空集合、停用权限。
- [ ] 运行测试，确认失败。
- [ ] 实现匹配函数与错误码常量（含 10008/10009/10010/20005）。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task P2: 权限树与 CRUD 服务

**Files:**
- Modify: `src/modules/permission/model.py`、`schema.py`、`repository.py`、`service.py`、`api.py`
- Test: `test/test_permission_crud.py`、`test/test_permission_tree.py`

- [ ] 编写测试：树组装、`include_disabled`、legacy 标记、创建校验、父级循环、删除引用检查。
- [ ] 运行测试，确认失败。
- [ ] 实现 schema/repository/service/api；确保 `/tree` 与 `/` 注册在 `/{id}` 之前。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task P3: 路由接入权限码

**Files:**
- Modify: `src/modules/*/api.py`（按 PRD 7.5 映射）
- Test: `test/test_route_coverage.py`

- [ ] 编写测试：遍历 `app.routes`，白名单外每个路由都有权限声明。
- [ ] 运行测试，确认失败并得到未覆盖路由清单。
- [ ] 按 7.5 映射为每个路由添加 `require_permission`；补齐 any-of。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task P4: 权限管理页

**Files:**
- Modify: `app/src/pages/system/Permissions.tsx`、`app/src/services/api/system.ts`、`app/src/services/mock/system.ts`
- Test: `npm.cmd run build` + 手工走查

- [ ] 扩展权限类型字段与 `getPermissionTree`。
- [ ] 实现树形展示、启停用、编辑、删除与错误提示。
- [ ] 运行 `npm.cmd run build`，确认通过。
- [ ] 手工验证停用权限可见、可恢复。
- [ ] 按用户指定消息提交。

### Task P5: 错误码整改

**Files:**
- Modify: `src/core/exceptions.py`、`src/modules/auth/service.py`、`src/modules/user/service.py`、`src/modules/role/service.py`、`src/modules/permission/service.py`
- Modify: `src/core/error_codes.py`
- Test: `test/test_error_codes.py`

- [ ] 编写测试：登录用户不存在 10003；管理接口用户不存在 10005；用户名/邮箱冲突 10006/10007；角色不存在 20001；角色编码冲突 20005；权限不存在 30001；权限码冲突 30003；`ERR_PERM_NOT_FOUND=40003` 不再出现。
- [ ] 运行测试，确认失败。
- [ ] 按 PRD 15.1 整改现有服务错误码；常量集中到 `error_codes.py`。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

---

## 6. 测试与验收

| 用例 | 断言 |
|------|------|
| 通配符 | `agent:*` 匹配 `agent:create`/`agent:menu` |
| 超管 | 任意接口放行 |
| 无权限 | HTTP 403 |
| 停用权限 | 不出现在 `/auth/me`，鉴权拒绝 |
| 权限树 | 默认不含停用；`include_disabled=true` 含停用；legacy 标记 |
| 创建校验 | 重复 code、菜单缺 path、父级为按钮、父级循环均报对应错误码 |
| 删除 | 有子级/被引用拒绝 |
| 路由覆盖 | 白名单外无遗漏 |

## 7. 风险

| 风险 | 应对 |
|------|------|
| 路由权限声明散落 | 统一常量与装饰器；覆盖测试 |
| 旧权限码被误当通配符 | 显式映射与 legacy 标记 |
| 停用权限从管理页消失 | `include_disabled=true` |
| 菜单/按钮父子链断裂 | 创建时强制 parent_id 规则；祖先补齐 |
