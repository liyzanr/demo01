# 辰光 Agent 平台 RBAC V2 实施计划总览

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有前后端分离架构上落地 RBAC V2：账号密码 + 验证码登录、服务端接口鉴权、左侧菜单过滤、按钮级权限控制，以及权限/角色/用户管理。

**Architecture:** 保持现有模块化单体后端（FastAPI + SQLAlchemy 异步 + Pydantic）与 React SPA 前端。后端新增统一权限树、`require_permission` 依赖与路由覆盖检查；前端新增 PermissionContext、菜单数据化、路由守卫与 `<Permission>` 组件。所有安全判定以服务端为准，前端控制只负责体验。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0（async）、Pydantic v2、Alembic、SQLite（本地）/ MySQL（可选）、React 19、TypeScript 严格模式、Vite、shadcn/Radix、Tailwind CSS v4。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`

## Global Constraints

- 后端 Python 3.13，遵循 PEP 8 / PEP 257，全部类型提示；Pydantic v2、SQLAlchemy 2.0 类型化写法。
- 前端 React 19 + TypeScript strict（`strict`、`noUnusedLocals`、`noUnusedParameters`），路径别名 `@/* → ./src/*`。
- 本地默认 SQLite（`sqlite+aiosqlite:///./chenguang.db`）+ fakeredis；MySQL/Redis 为可选生产配置。
- 所有接口统一 `/api/v1` 前缀与 `{code, message, data}` 响应体；分页使用 `PageResult`。
- 除公开/登录即可白名单外，所有后端路由必须声明权限码；缺失即视为测试失败。
- 认证/授权失败返回真实 HTTP 401/403；业务错误返回 HTTP 200 + 业务 code。
- 禁止在日志中输出 token、密码、密码哈希、验证码明文。
- 生产环境启用 HTTPS、CORS 白名单；关闭或保护 `/docs`、`/openapi.json`；403 包体包含请求路径。
- 不引入新的运行时依赖；如确需新增，先在计划评审中说明理由。
- 计划书只描述设计、接口、任务与验证，不包含实现代码。
- 所有提交消息由用户指定后执行；计划中的提交步骤仅为占位。

## Review Focus

1. **未登录响应体**：缺少 `Authorization` 头时，FastAPI 默认返回 `{"detail": ...}`；必须改为 `{code:401,...}`，否则前端 401 跳转失效。
2. **已有库 operator 旧权限码**：`user:list/role:list/permission:list` 不能原样映射，否则 operator 会看到系统管理；内置演示角色按 code 重置为默认绑定。
3. **停用/兼容权限**：角色权限“全量覆盖”保存时，`status=false` 或 `visible=false` 的已授权限不能被静默清空；权限管理页需要 `include_disabled=true`。
4. **防提权**：非超管不能给自己分配 admin 角色、不能修改自己的角色、不能授予或删除自己没有的权限；内置 admin 角色仅超管可编辑。
5. **父子链完整性**：按钮 `parent_id` 缺失会导致“有按钮权限但菜单不可见”或“菜单可见但接口 403”；供应商读接口需要 any-of，避免新建模型页 403。

---

## 1. 概要设计

### 1.1 设计目标与范围

本期只做 RBAC V2，不实现对话/统计/API Key/审计/告警/系统配置的后端模块。目标：

1. 认证链路可靠：验证码、bcrypt、JWT 30 分钟、统一 401/403。
2. 授权可落地：统一权限树 + 服务端强制校验 + 路由覆盖检查。
3. 前端权限可见性：菜单过滤、路由守卫、按钮显隐。
4. 管理闭环：权限树、角色授权、用户角色分配。
5. 可迁移：空库、基线库、缺版本库三类启动路径均可验证。

### 1.2 总体架构

```mermaid
flowchart LR
  subgraph Browser[浏览器]
    UI[React 页面]
    PC[PermissionContext]
    PG[PermissionGuard]
    PB[Permission 按钮组件]
  end
  subgraph API[FastAPI 后端]
    R[Router 层]
    AUTH[get_current_user]
    PERM[require_permission]
    SVC[Service 层]
    REPO[Repository 层]
    DB[(SQLite / MySQL)]
    RDS[(fakeredis / Redis)]
  end
  UI --> PC
  UI --> PG
  UI --> PB
  UI -->|Bearer token| R
  R --> AUTH --> PERM --> SVC --> REPO --> DB
  R --> RDS
  PC -->|/auth/me, /auth/me/menus| R
```

### 1.3 模块划分与职责

| 计划书 | 后端职责 | 前端职责 |
|--------|----------|----------|
| `auth-plan.md` | 登录、验证码、JWT、`/auth/me`、`/auth/me/menus`、登出、401 语义、安全整改 | 登录页、token 存储、登录后权限加载触发 |
| `permission-plan.md` | 权限表扩展、权限树、权限 CRUD、`permission_matches`、`require_permission`、路由覆盖检查、错误码常量 | 权限管理页（菜单/按钮树，含停用项） |
| `role-plan.md` | 角色 CRUD、`is_system`、分配权限、祖先补齐、防提权 | 角色管理页、权限树勾选 |
| `user-plan.md` | 用户更新、重置密码、分配角色、删除保护 | 用户管理页、角色分配弹窗 |
| `frontend-rbac-plan.md` | — | PermissionContext、菜单渲染、路由守卫、按钮组件、403 页、API Client 401/403、业务页按钮接入 |
| `data-migration-plan.md` | Alembic 结构迁移、旧码映射、默认角色、`init_data`、`bootstrap_db`、SQLite/MySQL | — |
| `testing-plan.md` | pytest 测试矩阵、路由覆盖、迁移三路径、验收清单 | 前端手工验收清单（暂无 Vitest） |

### 1.4 模块依赖与实施顺序

```mermaid
flowchart TD
  M1[data-migration M1 配置/PRAGMA] --> M2[data-migration M2 结构迁移]
  M2 --> P1[permission P1 匹配/错误码]
  P1 --> P2[permission P2 模型/CRUD/路由]
  P2 --> M3[data-migration M3 数据迁移/种子]
  M3 --> AU[auth]
  M3 --> RO[role]
  M3 --> US[user]
  AU --> FR[frontend-rbac]
  RO --> FR
  US --> FR
  FR --> TP[testing]
  P2 --> TP
```

建议执行顺序：

1. `data-migration` M1 配置与 SQLite PRAGMA；
2. `data-migration` M2 结构迁移；
3. `permission` P1 匹配函数/错误码；
4. `permission` P2 权限模型/CRUD/路由；
5. `data-migration` M3 数据迁移与种子（依赖 P2 的扩展模型）；
6. `permission` P3 路由接入、P4 权限页、P5 错误码整改；
7. `auth` → `role` → `user`；
8. `frontend-rbac` → 模块前端页；
9. `testing` 全量验收。

`permission` 是其他模块的权限码与校验基础；`auth` 的 `/auth/me` 依赖权限加载；前端在所有后端契约稳定后接入。

### 1.5 关键数据模型

| 表 | 关键字段 | 本期变化 |
|----|----------|----------|
| `permissions` | `code`、`name`、`type(menu/button/api)`、`parent_id`、`path`、`icon`、`sort`、`visible`、`status`、`api_method`、`api_path` | 新增字段与索引；树形结构 |
| `roles` | `code`、`name`、`description`、`is_system` | 新增 `is_system`，admin 为内置 |
| `users` | 现有字段 + `is_superuser` | 不新增字段；更新/删除加保护 |
| `role_permissions` | `role_id`、`permission_id` | 外键调整：role_id CASCADE，permission_id RESTRICT |
| `user_roles` | `user_id`、`role_id` | 外键调整：user_id CASCADE，role_id RESTRICT |

### 1.6 请求链路

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as ApiClient
  participant R as FastAPI Router
  participant U as get_current_user
  participant P as require_permission
  participant S as Service
  participant D as DB
  B->>C: 发起业务请求 + Bearer token
  C->>R: HTTP /api/v1/...
  R->>U: 解析 JWT、查询用户
  U->>D: 加载 user + roles + permissions(status=true)
  U-->>R: User
  R->>P: 校验所需权限码
  P-->>R: 放行 / BizException(403)
  R->>S: 调用服务
  S->>D: 读写数据
  S-->>R: 结果
  R-->>C: {code,message,data}
```

### 1.7 全局接口约定

- 成功：HTTP 200，`{code:200, message:"success", data:...}`。
- 业务错误：HTTP 200，`code` 为 10001/20001/30001 等，见 PRD 15.1。
- 未登录/token 失效：HTTP 401，`{code:401, message:"未登录或 token 已过期", data:null}`。
- 无权限：HTTP 403，`{code:403, message:"无权限执行该操作", data:null}`。
- 分页：`{items, total, page, page_size}`。

### 1.8 全局约束与横切设计

| 主题 | 决策 |
|------|------|
| 权限码 | 新增码必须匹配 `^[a-z0-9-]+(?::[a-z0-9-]+)+$`；旧码作为兼容权限保留 |
| 通配符 | `*` 全放行；`prefix:*` 前缀匹配；否则精确匹配；前后端算法一致 |
| 超管 | `is_superuser=true` 绕过 `require_permission`；`/auth/me` 返回 `["*"]` |
| 错误码 | 新增 `src/core/error_codes.py` 集中定义；整改现有冲突 |
| 日志 | 鉴权失败 warn 日志不带 token；禁止打印验证码明文 |
| 迁移 | `bootstrap_db.py` 三路径；SQLite `PRAGMA foreign_keys=ON` |
| 前端 | 菜单/按钮只是体验层；服务端 403 是最终边界 |

---

## 2. 详细设计（模块计划索引）

| 文件 | 内容 |
|------|------|
| `docs/design/plans/auth-plan.md` | 认证模块：登录、验证码、JWT、/auth/me、菜单树、登出、安全整改 |
| `docs/design/plans/permission-plan.md` | 权限模型、权限树、CRUD、授权内核、路由覆盖、错误码 |
| `docs/design/plans/role-plan.md` | 角色 CRUD、分配权限、祖先补齐、防提权 |
| `docs/design/plans/user-plan.md` | 用户更新、重置密码、分配角色、删除保护 |
| `docs/design/plans/frontend-rbac-plan.md` | PermissionContext、菜单、路由守卫、按钮组件、403、API Client |
| `docs/design/plans/data-migration-plan.md` | Alembic、旧码映射、默认角色、bootstrap 三路径 |
| `docs/design/plans/testing-plan.md` | 测试矩阵、路由覆盖、迁移测试、验收映射 |

### 2.1 待确认事项（来自 PRD 第 14 节）

以下事项不影响主体开发，执行前需产品/架构确认：

1. `operator` / `viewer` 的默认权限范围是否按 PRD 9.3 执行。
2. 权限管理页是否允许修改内置菜单 `code`（建议禁止）。
3. 菜单图标是否支持后台从图标库选择（建议第一版固定白名单）。
4. 业务按钮权限是否全量接入还是分批（建议 M4 全量）。
5. 删除用户采用物理删除还是软删除（建议物理删除 + 保护规则）。
6. 角色编码冲突计划使用 **20005**，需在实现前回写 PRD 15.1 并按文档流程审核。

---

## 3. 实施任务（总览级）

### Task 1: 共享契约确认（不重复创建）

**Files:** 无新增；共享契约由 `permission-plan.md` Task P1 唯一交付。

**Interfaces:**
- Consumes: `permission_matches(owned: str, required: str) -> bool`；`require_permission(*codes: str)`；`src/core/error_codes.py` 常量。

- [ ] 对照 `permission-plan.md` P1 的 Interfaces 确认名称、签名、错误码与本文档一致。
- [ ] 确认 `frontend-rbac-plan.md` 的匹配函数与后端使用同一组样例。
- [ ] 在总览标注“共享契约已对齐”，不重复创建文件或测试。

### Task 2: 按依赖顺序执行模块计划

- [ ] `data-migration-plan.md` Task M1（配置/SQLite PRAGMA）。
- [ ] `data-migration-plan.md` Task M2（结构迁移）。
- [ ] `permission-plan.md` Task P1（匹配/错误码）。
- [ ] `permission-plan.md` Task P2（权限模型/CRUD/路由）。
- [ ] `data-migration-plan.md` Task M3/M4（数据迁移/种子/bootstrap）。
- [ ] `permission-plan.md` Task P3/P4/P5。
- [ ] `auth-plan.md` → `role-plan.md` → `user-plan.md`。
- [ ] `frontend-rbac-plan.md` 与各模块前端页。
- [ ] `testing-plan.md` 并跑完整验收。

---

## 4. 验收与交付定义

- 后端：`pytest` 全绿；路由覆盖检查通过；三类数据库启动路径均能登录。
- 前端：`npm.cmd run build` 通过；admin/operator/viewer 三种账号走查通过。
- 安全：无 token/坏 token/过期 token 均返回统一 401；越权接口返回 403；日志不含敏感信息。
- 文档：每个模块计划书与实现一致；接口契约无漂移。

## 5. 风险

| 风险 | 应对 |
|------|------|
| 计划之间接口漂移 | 以本总览的共享契约与各计划 Interfaces 为准；实现前先对齐 |
| 旧库迁移失败 | 先做 data-migration，三路径测试通过后再继续 |
| 前端菜单/按钮与后端权限码不一致 | 权限码集中常量；前端只引用常量字符串 |
| 防提权遗漏 | `test_escalation.py` 覆盖自我提权、删权、最后一个超管 |

## 6. 计划书使用说明

- 每个模块计划包含：概要设计、用例与接口交互、Mermaid 序列图、数据/接口契约、任务分解、测试与验收。
- 计划不包含实现代码；任务中的“实现”只描述行为、签名与文件位置。
- 执行时严格按模块依赖顺序；每个任务结束运行对应测试并按用户指定消息提交。
