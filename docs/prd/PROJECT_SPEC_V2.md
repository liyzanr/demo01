# 辰光 Agent 平台 PRD V2 — RBAC 权限体系

| 项目 | 内容 |
|------|------|
| 文档版本 | V2.0 |
| 文档状态 | **已评审**（2026-12-09 通过，待提交） |
| 编制日期 | 2026-12-09 |
| 基线文档 | [`docs/PROJECT_SPEC.md`](../PROJECT_SPEC.md) |
| 本期主题 | RBAC 认证与授权：登录认证、左侧菜单过滤、按钮级权限控制、后端接口鉴权 |
| 适用版本 | chenguang-agent-platform-v4 |

---

## 1. 背景与目标

### 1.1 背景

平台当前已具备用户、角色、权限三张 RBAC 基础表，以及账号密码 + 图形验证码 + JWT 的登录能力，但存在以下缺口：

1. **认证链路不完整**：JWT 密钥硬编码、登录 token 被打印到日志、认证失败返回 HTTP 200 而非 401，前端 401 跳转逻辑实际无法触发。
2. **授权未落地**：`roles → permissions` 只做了数据关系，**没有任何后端接口做权限码校验**，任意登录用户可调用任意接口。
3. **前端无权限控制**：左侧菜单在 `DashboardLayout.tsx` 中写死，所有登录用户看到完全相同的菜单；页面上的新增/编辑/删除按钮没有权限判断。
4. **权限模型不足以支撑菜单**：`permissions` 表只有 `code/name/description`，没有菜单类型、层级、路由、图标、排序等字段，无法驱动菜单树与按钮权限。

### 1.2 本期目标

构建一套**可配置、可扩展、前后端双重校验**的 RBAC 权限体系：

| 目标 | 衡量标准 |
|------|----------|
| 认证可靠 | 账号 + 密码 + 验证码登录；JWT 30 分钟；401/403 语义正确 |
| 菜单可过滤 | 左侧菜单由权限数据驱动，用户只能看到已授权菜单 |
| 按钮可控制 | 无权限的操作按钮不渲染；绕过前端直接调接口返回 403 |
| 权限可管理 | 管理员可在后台维护权限树、给角色分配权限、给用户分配角色 |
| 超管可兜底 | `is_superuser` 用户拥有全部权限，不受权限树配置影响 |

### 1.3 已确认的关键决策

| 决策项 | 结论 |
|--------|------|
| 权限数据模型 | **统一权限表**：菜单、按钮、接口权限共用 `permissions` 表，通过 `type` 区分 |
| 后端鉴权范围 | **全部接口强制校验**（登录、验证码、健康检查除外），`is_superuser` 绕过 |
| 令牌策略 | **单 JWT，30 分钟有效**，过期重新登录（不做 refresh token） |
| 安全增强范围 | **基础版**：验证码 + bcrypt + JWT + 禁用账号校验；本期不做失败锁定、登出黑名单、审计日志 |

### 1.4 方案取舍（Approaches）

| 决策 | 备选方案 | 取舍与结论 |
|------|----------|-----------|
| 权限模型 | ① 统一权限表；② 菜单表 + 权限码；③ 前端静态菜单 + 权限码 | 选 ①。一套数据同时驱动菜单、按钮、接口，角色授权只需勾一次；代价是按钮必须维护 `parent_id`、旧权限码需要显式映射，已在 6.3/6.4.2 给出解法。② 职责更清晰但多一套菜单 CRUD 且易不同步；③ 改动最小但菜单不可后台配置 |
| 后端鉴权 | ① 全部接口强制校验；② 仅管理接口校验；③ 仅前端控制 | 选 ①。RBAC 的安全边界必须在服务端，②会留下业务接口越权口子，③可被 Postman 直接绕过；改造量大通过 5.4 的路由覆盖测试兜底 |
| 令牌策略 | ① 单 JWT 30 分钟；② 双 Token；③ JWT + Redis 会话 | 选 ①。当前是内部平台，单 JWT 无状态、实现最简单；②需要刷新接口与并发处理，③需要会话中心，均超出本期 RBAC 范围。登出后 token 仍有效的风险已明确接受，后续可升级 |
| 安全范围 | ① 基础版；② 基础 + 失败锁定；③ 完整安全增强 | 选 ①。本期聚焦“认证 + 授权”本身；防提权（谁能给谁授权）属于授权核心，已强制纳入 5.3，不随“基础版”裁剪。失败锁定、登出黑名单、审计日志列入后续迭代 |

---

## 2. 范围

### 2.1 本期范围（In Scope）

1. 认证：登录、验证码、JWT 签发与校验、登出（前端清除 token）、当前用户信息。
2. 权限模型：`permissions` 表扩展为菜单/按钮/接口统一权限树；权限码规范与通配符。
3. 授权：后端 `require_permission` 依赖、全部业务接口接入。
4. 前端：权限上下文、菜单过滤、路由守卫、按钮级 `<Permission>` 组件、403 页面。
5. 管理端：权限管理（菜单/按钮 CRUD）、角色管理（分配权限）、用户管理（分配角色）。
6. 初始化数据：菜单权限树、按钮权限、admin/operator/viewer 三个角色的演示数据。
7. 数据库迁移与兼容：Alembic 结构迁移 + 幂等种子数据。

### 2.2 本期不做（Out of Scope）

- 登录失败次数限制、账号锁定。
- 登出后服务端 token 立即失效（黑名单/会话中心）。
- 操作审计日志、登录日志（`/system/audit` 页面暂不接入真实数据）。
- 双 Token / refresh token。
- 数据行级权限（如“只能看自己创建的 Agent”）。
- 第三方登录（OAuth2/LDAP/企业微信）。
- 菜单实时推送：角色权限变更后，用户下次刷新页面或重新登录生效。

### 2.3 现状基线（2026-12-09 代码核对）

| 层 | 现状 |
|----|------|
| 运行环境 | Python 3.13 + FastAPI；本地 SQLite（`chenguang.db`）+ fakeredis，无需 Docker |
| 后端模块 | 已实现：`user`、`auth`、`captcha`、`permission`、`role`、`provider`、`model`、`prompt`、`knowledge`、`tool`、`agent` |
| 后端未实现 | `conversation`、`analytics`、API Key、审计日志、告警规则、系统配置暂无后端模块（前端页面暂用 Mock 数据） |
| 认证 | 登录 + 验证码 + JWT 已实现；JWT 密钥硬编码、token 日志泄露、401 返回 HTTP 200 |
| 授权 | 三张 RBAC 表已存在；**无接口权限校验**；权限表无菜单/按钮字段 |
| 前端 | 登录页、路由守卫（仅判断 token）、全部页面已实现；菜单硬编码、无按钮级权限 |

> 本 PRD 中涉及 `conversation`、`analytics`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` 的**接口鉴权**，随对应后端模块实现时接入；本期先完成这些菜单的授权与显示控制。

---

## 3. 角色与核心场景

| 角色 | 说明 | 核心诉求 |
|------|------|----------|
| 超级管理员 admin | `is_superuser=true` | 全菜单、全按钮、全接口；维护权限树与角色 |
| 运营人员 operator | 业务角色 | 使用 Agent/Prompt/知识库等业务功能，看不到系统管理 |
| 只读访客 viewer | 业务角色 | 只能浏览业务菜单，不能新增/编辑/删除 |
| 平台管理员（非超管） | 被授予部分系统权限的角色 | 可管理用户/角色，但不能管理超出授权范围的模块 |

**核心场景**

1. 运营人员登录后，左侧只显示工作台、Agent、Prompt、知识库等已授权菜单。
2. 运营人员进入 Agent 列表，可看到“新建 Agent”“编辑”，但看不到“删除”。
3. 只读访客直接在地址栏输入 `/system/users`，被路由守卫拦截并跳转 403。
4. 只读访客用 Postman 直接调用 `POST /api/v1/agents`，后端返回 HTTP 403。
5. 超级管理员在角色管理页给 operator 勾选“删除 Agent”，operator 刷新页面后按钮出现。

---

## 4. 认证需求

### 4.1 登录

**接口**：`POST /api/v1/auth/login`

**请求体**：

```json
{
  "username": "admin",
  "password": "123456",
  "captcha_key": "550e8400-e29b-41d4-a716-446655440000",
  "captcha_code": "A3BX"
}
```

**处理顺序**（不可调换）：

1. 校验验证码：从 Redis 读取 `captcha:{captcha_key}`，不存在/过期返回 10001，值不匹配返回 10002；**校验失败不删除，允许用户在同一有效期内重试；校验成功后立即删除**（一次性）。
2. 查询用户：用户名不存在或密码错误，统一返回 **10003「用户名或密码错误」**（防止账号枚举）。
3. 校验账号状态：`is_active=false` 返回 10004「账号已被禁用」。
4. 更新 `last_login`。
5. 签发 JWT：`sub=user.id`、`username`、`email`，有效期 **30 分钟**。

**响应**：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "access_token": "eyJ...",
    "token_type": "bearer",
    "expires_in": 1800
  }
}
```

### 4.2 验证码

**接口**：`GET /api/v1/captcha`

- 生成 4 位大写字母 + 数字（去除易混淆字符 0/1/5）。
- 存储：`captcha:{uuid} = code`，TTL 300 秒。
- 返回 `key` + base64 PNG 图片。
- 本地开发使用 fakeredis（内存实现）；生产可切换真实 Redis。
- 验证码校验大小写不敏感。

### 4.3 当前用户信息

**接口**：`GET /api/v1/auth/me`（需登录）

**响应**：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "is_superuser": true,
    "roles": [{ "id": 1, "code": "admin", "name": "管理员" }],
    "permissions": ["*"]
  }
}
```

- 普通用户 `permissions` 为其所有角色下 **`status=true`** 的权限码并集；停用权限不返回，避免前端显示按钮而后端 403。
- 超级管理员统一返回 `["*"]`，前端据此放行全部权限。
- 该接口同时承担“前端刷新后恢复登录态”的职责。
- 前端 `hasPermission()` 必须实现与后端一致的匹配算法（含 `*` 与 `prefix:*`），不能只做精确字符串比较。

### 4.4 当前用户菜单树

**接口**：`GET /api/v1/auth/me/menus`（需登录）

**响应**：

```json
{
  "code": 200,
  "message": "success",
  "data": [
    {
      "id": 1,
      "code": "dashboard:menu",
      "name": "工作台",
      "path": "/",
      "icon": "LayoutDashboard",
      "sort": 10,
      "children": []
    },
    {
      "id": 2,
      "code": "agent:menu",
      "name": "Agent管理",
      "path": "/agents",
      "icon": "Bot",
      "sort": 20,
      "children": []
    }
  ]
}
```

规则：

- 只返回 `type=menu`、`status=true`、`visible=true` 且用户已授权的菜单。
- 菜单授权判断使用 5.2 的通配符匹配（如 `agent:*` 可授权 `agent:menu`），且只统计 `status=true` 的权限。
- 父级容器菜单（如 `system:menu`）只要存在任一可见子菜单就返回；**父级自身的权限码不强制要求**，避免“有子菜单却被父级权限挡住”。
- 不存在可见子菜单的父菜单不返回。
- 超级管理员返回全部启用菜单。
- 菜单按 `sort` 升序排列。

### 4.5 登出

- 前端清除 `localStorage.access_token` 与内存中的用户/权限状态，跳转 `/login`。
- 本期 JWT 无状态，登出后旧 token 在 30 分钟内仍可用（已确认接受该风险）。
- 可选提供 `POST /api/v1/auth/logout`，服务端仅返回成功，便于后续扩展黑名单。

### 4.6 认证失败语义

| 场景 | HTTP 状态 | 响应 code | 提示 |
|------|-----------|-----------|------|
| 未携带 token / token 非法 / token 过期 | 401 | 401 | 未登录或 token 已过期 |
| 用户不存在 / 已删除 | 401 | 401 | 未登录或 token 已过期 |
| 账号被禁用 | 401 | 401 | 账号已被禁用 |
| 验证码不存在或过期 | 200 | 10001 | 验证码不存在或已过期 |
| 验证码错误 | 200 | 10002 | 验证码错误 |
| 用户名或密码错误 | 200 | 10003 | 用户名或密码错误 |
| 账号被禁用（登录时） | 200 | 10004 | 账号已被禁用 |

> **必须修改现有全局异常处理器**：`BizException(code=401/403)` 必须返回真实 HTTP 401/403，否则前端 `ApiClient` 的 401 跳转逻辑永远不会触发。业务错误（10001 等）仍返回 HTTP 200 + 业务 code。
>
> **未携带 token 的 401 也必须走统一包体**：`OAuth2PasswordBearer` 需设置 `auto_error=False`，由 `get_current_user` 统一抛出 `BizException(401)`；否则 FastAPI 会直接返回 `{"detail": "Not authenticated"}`，前端无法按 `{code:401}` 处理。需补充“无 token / 非法 token / 过期 token”三种响应体测试。

### 4.7 安全要求

1. JWT 密钥从 `settings.JWT_SECRET` 读取（`.env` 配置），移除 `jwt_utils.py` 中的硬编码密钥，并提供 `.env.example` 默认值。
2. **禁止在日志中打印完整 token、密码、密码哈希、验证码明文**。整改点至少包括：
   - `src/core/deps.py` 中的 token 打印；
   - `src/utils/jwt_utils.py` 中的 payload/token 打印；
   - `src/modules/auth/service.py` 中的 `logger.info(f"生成token: {token}")`；
   - `src/modules/captcha/service.py` 中打印 `stored_code` / `captcha.code` 的 `print`。
   - 增加自动化测试：登录成功后读取日志，断言不包含 token 字符串；验证码生成/校验日志不包含验证码明文。
3. 密码使用 bcrypt 哈希存储，接口不返回 `hashed_password`。
4. JWT 仅包含 `sub/username/email/exp/iat`，不放入角色、权限等可变数据。
5. 生产环境必须启用 HTTPS；CORS 仅允许受信来源；生产环境关闭或保护 `/docs`、`/openapi.json`。
6. 演示账号 `admin / 123456` 仅用于本地开发，部署时必须修改。

---

## 5. 授权模型

### 5.1 权限码规范

采用 `模块:资源:动作` 三段式，菜单与业务模块可省略“资源”段：

| 类型 | 格式 | 示例 |
|------|------|------|
| 菜单 | `模块:menu` / `模块:资源:menu` | `agent:menu`、`system:user:menu` |
| 按钮 | `模块:动作` / `模块:资源:动作` | `agent:create`、`system:user:delete` |
| 接口 | 与按钮共用；无对应按钮时单独定义 | `analytics:export` |

规则：

- 全小写，单词之间用 `-` 连接，层级用 `:` 分隔（如 `system:user:reset-password`）。
- 新增权限码必须匹配 `^[a-z0-9-]+(?::[a-z0-9-]+)+$`。
- `code` 全局唯一。
- 菜单码以 `:menu` 结尾，便于前端识别。
- 动作码使用动词：`create / update / delete / list / view / publish / rollback / test / export / upload / assign-role / assign-permission` 等。
- 旧版通配符权限码（`agent:*`、`model:*` 等）不符合上述正则，作为**兼容权限**保留：`visible=false`、`status=true`、`type=button`，仅用于通配符匹配，不参与菜单展示。

### 5.2 通配符

为兼容已有种子数据并简化授权：

| 已授予 | 匹配范围 |
|--------|----------|
| `*` | 所有权限 |
| `agent:*` | 所有以 `agent:` 开头的权限（含 `agent:menu`、`agent:create`） |
| `agent:create` | 仅精确匹配 |

匹配算法：

```python
def permission_matches(owned: str, required: str) -> bool:
    if owned == "*":
        return True
    if owned.endswith(":*"):
        prefix = owned[:-1]          # "agent:"
        return required == prefix[:-1] or required.startswith(prefix)
    return owned == required
```

### 5.3 超级管理员与防提权

- `User.is_superuser = true` 时，后端 `require_permission` 直接放行。
- `/auth/me` 返回 `permissions: ["*"]`。
- `/auth/me/menus` 返回全部启用菜单。
- 前端 `hasPermission()` 对 `*` 直接返回 `true`。

**防提权规则（服务端强制，前端仅做提示）：**

1. 仅超级管理员可以设置/取消他人的 `is_superuser`；任何用户都不能修改自己的 `is_superuser`。
2. 仅超级管理员可以分配/回收内置 `admin` 角色（`role.code = 'admin'`）。
3. 非超级管理员分配角色时，目标角色的每一项权限都必须能被自身权限覆盖（按 5.2 通配符语义判断），否则拒绝（403）。
4. 非超级管理员给角色分配权限时，只能授予自身权限可覆盖的权限码（按 5.2 通配符语义判断），不能授予自己没有的权限。
5. 任何用户都不能修改自己的角色（`PUT /users/{id}/roles` 中 `id = 当前用户` 时拒绝）。
6. 不能删除当前登录用户；不能删除最后一个 `is_superuser=true` 的用户。
7. 不能取消最后一个超级管理员的超管标记（防止系统锁死）。
8. 内置角色（`is_system=true`，至少 `admin`）不可删除，不可修改 `code`。
9. 非超级管理员编辑角色权限时，**目标角色现有权限**和**提交的最终权限**都必须能被自身权限覆盖；否则拒绝（403）。这既防止授予越权权限，也防止把角色中自己没有的权限“全量覆盖”删掉。
10. 内置 `admin` 角色的权限仅超级管理员可编辑。

### 5.4 后端权限校验

新增依赖：

```python
def require_permission(*codes: str):
    async def checker(user: User = Depends(get_current_user)) -> User:
        if user.is_superuser:
            return user
        owned = {
            p.code
            for role in user.roles
            for p in role.permissions
            if p.status  # 停用的权限不参与鉴权
        }
        if any(permission_matches(o, c) for o in owned for c in codes):
            return user
        raise BizException(code=403, message="无权限执行该操作")
    return checker
```

接入规则：

- **公开接口白名单**（无需登录）：`POST /auth/login`、`GET /captcha`、`POST /captcha`、`GET /health`、`GET /docs`、`GET /openapi.json`。
- **登录即可白名单**（不校验权限码）：`GET /auth/me`、`GET /auth/me/menus`、`POST /auth/logout`、`GET /users/me`。
- 其余全部接口必须声明权限码；白名单需以常量形式集中维护，禁止散落在各处。
- 查询类接口使用菜单码或 `:list` / `:view` 权限；写操作使用动作码。
- 一个接口需要多个权限之一时传入多个 code（`any` 语义）。
- 权限码与接口的对应关系写入本文档第 9 节；实现时以常量化方式集中管理，避免散落字符串。
- **路由覆盖检查**：应用启动或测试时遍历 `app.routes`，断言每个路由要么在公开/登录即可白名单中，要么已声明权限码；缺失则启动失败/测试失败。
- **路由顺序**：`GET /permissions/tree` 必须注册在 `GET /permissions/{permission_id}` 之前，否则会被动态路由捕获导致 422。
- **未登录响应**：`OAuth2PasswordBearer(auto_error=False)` + 自定义 401，保证统一包体。

### 5.5 权限加载与性能

- `get_current_user` 已通过 `lazy="selectin"` 加载 `roles → permissions`，单次请求产生 3 条查询（用户、角色、权限），可接受。
- 本期不引入权限缓存；若后续性能不足，可在 Redis 缓存“用户 → 权限码集合”，角色/用户变更时主动失效。
- `permissions(code)` 唯一索引；`parent_id`、`type` 建普通索引。

---

## 6. 数据模型设计

### 6.1 permissions 表扩展

在现有 `code/name/description` 基础上新增：

| 字段 | 类型 | 必填 | 默认 | 说明 |
|------|------|------|------|------|
| `type` | VARCHAR(20) | 是 | `button` | `menu` / `button` / `api` |
| `parent_id` | BIGINT NULL | 否 | NULL | 父权限 ID；菜单支持多级 |
| `path` | VARCHAR(200) NULL | 否 | NULL | 菜单路由，`type=menu` 时必填 |
| `icon` | VARCHAR(50) NULL | 否 | NULL | 图标名（Lucide 组件名） |
| `sort` | INT | 是 | 0 | 同级排序，升序 |
| `visible` | BOOLEAN | 是 | true | 菜单是否显示（仍可授权） |
| `status` | BOOLEAN | 是 | true | 启用/停用；停用后不参与鉴权与菜单 |
| `api_method` | VARCHAR(10) NULL | 否 | NULL | 仅 `type=api`，用于文档与审计 |
| `api_path` | VARCHAR(200) NULL | 否 | NULL | 仅 `type=api` |

约束与索引：

- `code` 唯一索引（已有）。
- `idx_permissions_parent_id (parent_id)`。
- `idx_permissions_type (type)`。
- `parent_id` 外键 `ON DELETE RESTRICT`（存在子权限时禁止删除父级）。
- `parent_id` 不得指向自身或自己的后代，服务端保存时校验（错误码 30007）。
- 删除被角色引用的权限时返回业务错误，不做级联删除。

### 6.1.1 roles 表扩展

新增：

| 字段 | 类型 | 必填 | 默认 | 说明 |
|------|------|------|------|------|
| `is_system` | BOOLEAN | 是 | false | 内置角色标记；内置角色不可删除、不可修改 `code` |

种子数据中将 `admin` 角色标记 `is_system=true`；`operator`、`viewer` 为普通角色。

### 6.2 关联表与删除语义

沿用现有结构，不新增字段：

- `role_permissions(role_id, permission_id)`：角色拥有的权限。
- `user_roles(user_id, role_id)`：用户拥有的角色。

外键行为调整为：

| 外键 | 删除行为 | 原因 |
|------|----------|------|
| `role_permissions.role_id` | `CASCADE` | 删除角色时清理其权限关联（删除前仍校验用户引用） |
| `role_permissions.permission_id` | `RESTRICT` | 权限被角色引用时禁止删除 |
| `user_roles.user_id` | `CASCADE` | 删除用户时清理其角色关联 |
| `user_roles.role_id` | `RESTRICT` | 角色被用户引用时禁止删除 |

补充要求：

- SQLite 连接初始化时执行 `PRAGMA foreign_keys=ON`，否则外键约束不生效。
- 服务层必须做引用检查并返回 20002/30002，不依赖数据库级联：
  - 删除角色前检查 `user_roles` 是否存在引用；有则拒绝。
  - 删除权限前检查 `role_permissions` 是否存在引用、是否存在子权限；有则拒绝。
- 删除用户前检查是否为当前用户、是否为最后一个超管；均拒绝。

### 6.3 权限树组装

- 后端按 `parent_id` 组装树，孤儿节点（父级被禁用）不返回。
- 菜单树与权限分配树共用数据，区别仅在过滤条件：
  - 菜单树：`type=menu AND status=true AND visible=true`，且用户已授权。
  - 分配树：默认只含 `status=true` 的权限（含按钮），供角色管理勾选；权限管理页传入 `include_disabled=true` 获取含停用节点的完整树。
- **祖先菜单自动补齐**：保存角色权限时，后端自动将所选权限的所有祖先菜单一并写入 `role_permissions`；前端勾选子项时同步勾选父级。这样“有按钮权限但看不到菜单”的情况不会发生。按钮权限的 `parent_id` 必须指向所属模块菜单（见 9.2），否则补齐链断裂。
- 角色权限保存采用“全量覆盖”语义：请求体为最终 `permission_ids` 列表，后端先删后插，事务内完成。
- **兼容权限（`visible=false` 的旧码）**：分配树仍需返回，前端放在“兼容权限”分组中展示并保持勾选；全量覆盖保存时若用户未取消，则原样保留，避免旧角色权限被静默清空。
- 保存前校验：`permission_ids` 必须存在且 `status=true`；非超管只能提交自己拥有的权限（见 5.3）。

### 6.4 迁移与种子数据策略

#### 6.4.1 结构迁移

1. 新增 Alembic 迁移：为 `permissions` 增加 6.1 中字段与索引，为 `roles` 增加 `is_system`。
2. 新增非空字段必须提供 `server_default`：`type='button'`、`sort=0`、`visible=1`、`status=1`、`is_system=0`，保证已有记录可迁移。
3. SQLite 不支持直接 `ALTER TABLE` 增删约束，涉及外键/约束变更时使用 `op.batch_alter_table`。
4. 关联表外键按 6.2 调整为 `CASCADE/RESTRICT`；SQLite 下同时开启 `PRAGMA foreign_keys=ON`。
5. 迁移脚本避免使用数据库特有函数（如 MySQL `now()`）；SQLite 主键使用 `BigInteger().with_variant(Integer, "sqlite")`。
6. `DATABASE_URL` 改为可配置项：默认 `sqlite+aiosqlite:///./chenguang.db`，可通过 `.env` 覆盖为 MySQL，便于双库迁移验证。
7. **现有迁移审计**：基线迁移中使用了 `BigInteger` 主键和 `server_default=sa.text('now()')`（如 `a634a40121c4_新建users表.py`），在空 SQLite 库上执行会失败。必须二选一并在测试中覆盖：
   - 修正现有迁移为 SQLite 兼容写法；或
   - 明确“全新库走 `init_data.py` 的 `create_all` + `alembic stamp head`”路径，并验证该路径下所有表字段与迁移后的结构一致。
8. 空库验收必须包含“迁移/建库完成后能登录”，不能只验证 DDL 执行成功。

#### 6.4.2 旧权限码映射（必须显式迁移）

旧码不是通配符，不能依赖 `permission_matches` 自动兼容，必须在数据迁移中写入新关联：

| 旧权限码 | 新权限码 |
|----------|----------|
| `user:list` | `system:user:menu` |
| `user:create` | `system:user:create` |
| `user:update` | `system:user:update` |
| `user:delete` | `system:user:delete` |
| `role:list` | `system:role:menu` |
| `role:assign` | `system:user:assign-role` |
| `permission:list` | `system:permission:menu` |
| `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` | 保留为通配符，无需转换 |

迁移步骤：

1. 插入新权限码（菜单 + 按钮）。
2. 按上表把每个角色的旧码关联转换为新码关联（插入新关联）。
3. 旧权限码保留在 `permissions` 表中并标记 `visible=false`，用于兼容尚未转换的自定义角色；不删除，避免破坏关联。
4. 迁移必须幂等：重复执行不会产生重复关联（复合主键天然防重）。

#### 6.4.3 默认角色绑定策略

- **全新库**：`init_data.py` 创建 `admin / operator / viewer` 三个角色并写入 9.3 的默认权限。
- **已有库**：由一次性 Alembic 数据迁移写入默认绑定，执行一次后不再重复。
- **内置演示角色按 `code` 识别**（`admin` / `operator` / `viewer`）：
  - 迁移时**重置为 9.3 的默认绑定**，旧权限码不再映射到这些角色。
  - 原因：现有 `operator` 持有的 `user:list / role:list / permission:list` 是 `init_data.py` 早期种子写入的演示数据，不是管理员配置；若按 6.4.2 原样映射，operator 会看到系统管理菜单，与 3.1/11.2 的验收目标冲突。
- **自定义角色**（非上述三个 code）：
  - 按 6.4.2 映射旧权限码到新权限码；
  - 仅在角色“尚无任何非兼容权限绑定”时写入默认绑定，已有自定义权限不覆盖。
- `init_data.py` 在 `users` 表非空时直接返回的现状需调整：**新权限树的 upsert 与默认角色绑定必须独立于“是否已有用户”**；已有库由迁移负责，全新库由 init_data 负责，两者不交叉。
- 权限行 upsert 只更新展示字段（name/type/path/icon/sort/visible/status），不覆盖角色绑定。

#### 6.4.4 `bootstrap_db.py` 行为要求

| 场景 | 要求 |
|------|------|
| 全新库（无 `chenguang.db`） | `init_data.py` 用当前模型 `create_all` + `alembic stamp head`；或 `alembic upgrade head` 后灌数据。两种路径都必须实测“启动后可登录” |
| 已有库且 `alembic_version` 存在 | 执行 `alembic upgrade head`，真正执行本次迁移 |
| 已有库但缺少 `alembic_version` | **先 `alembic stamp d858feccac09`（V2 之前的基线），再 `alembic upgrade head`**；禁止直接 `stamp head`，否则会跳过本次字段迁移并导致 `no such column` |
| 迁移失败 | 备份 `chenguang.db.bak_<时间戳>` 后重建仅限本地开发；生产环境必须中止并人工处理，不得自动重建 |
| 重复执行 | 所有步骤幂等；迁移/种子重复执行不产生重复数据 |

> 验收必须分别覆盖“空库”“已有库已到基线”“已有库缺少 alembic_version”三种情况，不能只验证空库。

---

## 7. 接口设计

> 所有接口统一前缀 `/api/v1`，统一响应体 `{code, message, data}`。

### 7.1 认证

| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| POST | `/auth/login` | 公开 | 账号密码 + 验证码登录 |
| GET | `/captcha` | 公开 | 获取验证码 |
| POST | `/captcha` | 公开 | 校验验证码（独立接口，登录流程内部同样使用） |
| GET | `/auth/me` | 登录即可 | 当前用户 + 角色 + 权限码 |
| GET | `/auth/me/menus` | 登录即可 | 当前用户可见菜单树 |
| POST | `/auth/logout` | 登录即可 | 可选，服务端无状态，仅返回成功 |

> `GET /health`、`GET /docs`、`GET /openapi.json` 为公开接口。生产环境应关闭或保护 `/docs` 与 `/openapi.json`。

### 7.2 用户管理

| 方法 | 路径 | 所需权限 | 说明 |
|------|------|----------|------|
| GET | `/users/search` | `system:user:menu` | 分页搜索用户 |
| GET | `/users` | `system:user:menu` | 用户列表 |
| GET | `/users/{id}` | `system:user:menu` | 用户详情 |
| POST | `/users` | `system:user:create` | 创建用户 |
| PUT | `/users/{id}` | `system:user:update` | 更新用户（新增；`is_superuser` 仅超管可改） |
| DELETE | `/users/{id}` | `system:user:delete` | 删除用户（禁止删除自己/最后一个超管） |
| PUT | `/users/{id}/roles` | `system:user:assign-role` | 分配角色 |
| GET | `/users/{id}/roles` | `system:user:assign-role` | 查询用户已分配角色 |
| PUT | `/users/{id}/password` | `system:user:reset-password` | 重置密码（新增） |
| GET | `/users/me` | 登录即可 | 当前用户（兼容旧接口） |

> 防提权校验见 5.3：非超管分配角色时，目标角色权限必须能被自身权限覆盖；编辑角色权限时，“现有权限 + 提交权限”都必须能被自身权限覆盖；禁止修改自己的角色与 `is_superuser`；内置 `admin` 角色仅超管可编辑。

### 7.3 角色管理

| 方法 | 路径 | 所需权限 | 说明 |
|------|------|----------|------|
| GET | `/roles/search` | `system:role:menu` | 分页搜索 |
| GET | `/roles/` | `system:role:menu` | 角色列表 |
| GET | `/roles/{id}` | `system:role:menu` | 角色详情 |
| POST | `/roles` | `system:role:create` | 创建角色 |
| PUT | `/roles/{id}` | `system:role:update` | 更新角色（内置角色不可改 code） |
| DELETE | `/roles/{id}` | `system:role:delete` | 删除角色（内置角色/被用户引用时拒绝） |
| PUT | `/roles/{id}/permissions` | `system:role:assign-permission` | 分配权限（非超管只能授予自身权限） |

> `GET /roles/` 需同时允许 `system:role:menu` **或** `system:user:assign-role` 任一权限（any-of），以便用户管理页在分配角色时加载角色列表。

### 7.4 权限管理

| 方法 | 路径 | 所需权限 | 说明 |
|------|------|----------|------|
| GET | `/permissions/tree` | `system:permission:menu` **或** `system:role:assign-permission` | 权限树（含按钮）；`include_disabled=true` 仅 `system:permission:menu` 可用 |
| GET | `/permissions/` | `system:permission:menu` | 权限列表（兼容旧接口） |
| GET | `/permissions/search` | `system:permission:menu` | 分页搜索 |
| GET | `/permissions/{id}` | `system:permission:menu` | 权限详情 |
| POST | `/permissions` | `system:permission:create` | 创建权限 |
| PUT | `/permissions/{id}` | `system:permission:update` | 更新权限 |
| DELETE | `/permissions/{id}` | `system:permission:delete` | 删除权限（有子级/被引用时拒绝） |

> 权限树接口必须支持 any-of，否则只有“分配权限”而没有“权限管理”菜单的角色无法打开分配界面。
> `include_disabled` 默认 `false`：角色分配只看到启用权限；权限管理页传 `true`，以便查看、重新启用或删除已停用权限。
> `GET /permissions/tree` 与 `GET /permissions/` 必须注册在 `GET /permissions/{permission_id}` **之前**，否则会被动态路由捕获并返回 422。

### 7.5 业务模块接口鉴权映射

> 下表与当前 `app.routes` 实际路由逐条对应；实现后由 5.4 的覆盖检查测试保证无遗漏。

| 接口 | 所需权限 |
|------|----------|
| `GET /agents`、`GET /agents/{id}`、`GET /agents/{id}/versions` | `agent:menu` |
| `POST /agents` | `agent:create` |
| `PUT /agents/{id}` | `agent:update` |
| `DELETE /agents/{id}` | `agent:delete` |
| `POST /agents/{id}/start` | `agent:start` |
| `POST /agents/{id}/stop` | `agent:stop` |
| `POST /agents/{id}/publish` | `agent:publish` |
| `POST /agents/{id}/rollback` | `agent:rollback` |
| 前端 `/agents/{id}/test` 页面 | 暂无后端接口；后端实现后使用 `agent:test` |
| `GET /models`、`GET /models/{id}` | `model:menu` |
| `POST /models` | `model:create` |
| `PUT /models/{id}` | `model:update` |
| `DELETE /models/{id}` | `model:delete` |
| `GET /providers`、`GET /providers/{id}` | any-of：`model:menu` / `model:create` / `model:update` / `model:provider:manage` |
| `POST/PUT/DELETE /providers/*` | `model:provider:manage` |
| `POST /providers/{id}/test` | `model:test` |
| `GET /prompts`、`GET /prompts/{id}`、`GET /prompts/{id}/versions` | `prompt:menu` |
| `POST /prompts` | `prompt:create` |
| `PUT /prompts/{id}` | `prompt:update` |
| `DELETE /prompts/{id}` | `prompt:delete` |
| `POST /prompts/{id}/publish` | `prompt:publish` |
| `POST /prompts/{id}/rollback` | `prompt:rollback` |
| `GET /knowledge-bases/*`（查询类） | `knowledge:menu` |
| `POST /knowledge-bases` | `knowledge:create` |
| `PUT /knowledge-bases/{id}`、`PUT /knowledge-bases/{id}/config` | `knowledge:update` |
| `DELETE /knowledge-bases/{id}` | `knowledge:delete` |
| `POST /knowledge-bases/{id}/documents` | `knowledge:upload` |
| `DELETE /knowledge-bases/{id}/documents/{doc_id}` | `knowledge:document:delete` |
| `POST /knowledge-bases/{id}/documents/{doc_id}/retry` | `knowledge:document:retry` |
| `PUT/DELETE /knowledge-bases/{id}/segments/{seg_id}` | `knowledge:segment:manage` |
| `POST /knowledge-bases/{id}/retrieval-test` | `knowledge:retrieval:test` |
| `GET /tools`、`GET /tools/{id}` | `tool:menu` |
| `POST /tools` | `tool:create` |
| `PUT /tools/{id}` | `tool:update` |
| `DELETE /tools/{id}` | `tool:delete` |
| `POST /tools/{id}/enable`、`POST /tools/{id}/disable` | `tool:enable` |
| `POST /tools/{id}/test` | `tool:test` |
| `GET /conversations/*` | `conversation:menu`（后端未实现，待接入） |
| `GET /analytics/*` | `analytics:menu`（后端未实现，待接入） |

> 完整映射在实现阶段以常量表维护（建议 `src/core/permissions.py`），并在 CI 中校验“所有路由均已声明权限码”。
>
> `conversation`、`analytics` 以及系统管理扩展（API Key / 审计 / 告警 / 系统配置）当前**没有后端模块**，对应前端页面暂用 Mock 数据。本期先完成这些菜单的授权与显示控制，接口鉴权随后端模块实现时按同一规则接入。

---

## 8. 前端设计

### 8.1 状态管理

新增 `PermissionProvider`（React Context），在 `AuthGuard` 内、路由外层挂载：

```ts
interface AuthState {
  user: CurrentUser | null
  permissions: Set<string>
  menus: MenuNode[]
  isSuperuser: boolean
  loading: boolean
  refresh: () => Promise<void>
  hasPermission: (code: string) => boolean
}
```

`hasPermission(code)` 必须与后端 `permission_matches` 完全一致：`*` 全放行、`prefix:*` 前缀匹配、否则精确匹配；**不能只做 `permissions.has(code)`**。建议把匹配函数抽到 `app/src/utils/permission.ts`，并补前后端一致性测试。

加载流程：

1. 登录成功 → 保存 token → 调用 `/auth/me` + `/auth/me/menus` → 写入 Context。
2. 页面刷新 → `AuthGuard` 发现 token 存在 → 重新拉取上述两个接口。
3. 任一接口返回 401 → 清除 token → 跳转 `/login`。
4. 角色/权限变更后，管理员刷新页面即可看到最新权限（本期不做实时推送）。
5. Mock 模式下（`VITE_USE_MOCK != 'false'`）同步实现 `getMe`、`getMenus`，返回超级管理员演示数据，保证前端可脱离后端独立调试。

### 8.2 菜单过滤

1. `DashboardLayout` 不再使用硬编码数组，改为渲染 `menus` 树。
2. 图标：后端返回 Lucide 组件名（如 `Bot`、`Brain`），前端通过白名单映射；未知图标使用默认图标。
3. 父级“系统管理”在无可见子菜单时不显示；当前路由命中子菜单时自动展开父级。
4. **父级容器菜单只做展开/收起，不作为导航链接**；直接访问 `/system` 时重定向到第一个可见子菜单，避免落入前端兜底路由。
5. 菜单排序完全由后端 `sort` 决定。
6. 面包屑基于当前路由与菜单树生成。
7. 侧边栏底部用户信息（用户名/邮箱/头像）改为读取 `PermissionContext.user`，移除硬编码的“管理员 / admin@example.com”。

### 8.3 路由守卫

新增 `PermissionGuard`，路由配置中声明所需权限码：

| 路由 | 权限码 |
|------|--------|
| `/` | `dashboard:menu` |
| `/profile`、`/settings` | 登录即可 |
| `/agents` | `agent:menu` |
| `/agents/create` | `agent:create` |
| `/agents/:id` | `agent:menu` |
| `/agents/:id/edit` | `agent:update` |
| `/agents/:id/test` | `agent:test` |
| `/agents/:id/versions` | `agent:menu` |
| `/agents/:id/monitor` | `agent:monitor:view` |
| `/models` | `model:menu` |
| `/models/create` | `model:create` |
| `/models/:id/edit` | `model:update` |
| `/models/:id/test` | `model:test` |
| `/models/providers` | `model:provider:manage` |
| `/prompts` | `prompt:menu` |
| `/prompts/create` | `prompt:create` |
| `/prompts/:id/edit` | `prompt:update` |
| `/prompts/:id/versions` | `prompt:menu` |
| `/knowledge` | `knowledge:menu` |
| `/knowledge/create` | `knowledge:create` |
| `/knowledge/:id` | `knowledge:menu` |
| `/knowledge/:id/documents` | `knowledge:menu` |
| `/knowledge/:id/segments` | `knowledge:menu`（页面内管理操作再校验 `knowledge:segment:manage`） |
| `/knowledge/:id/test` | `knowledge:retrieval:test` |
| `/tools` | `tool:menu` |
| `/tools/create` | `tool:create` |
| `/tools/:id` | `tool:menu` |
| `/conversations`、`/conversations/:id` | `conversation:menu` |
| `/analytics` | `analytics:menu` |
| `/analytics/costs` | `analytics:cost:view` |
| `/analytics/evaluation` | `analytics:evaluation:view` |
| `/system/users` | `system:user:menu` |
| `/system/roles` | `system:role:menu` |
| `/system/permissions` | `system:permission:menu` |
| `/system/api-keys` | `system:apikey:menu` |
| `/system/audit` | `system:audit:menu` |
| `/system/alerts` | `system:alert:menu` |
| `/system/settings` | `system:setting:menu` |

> 规则：列表/详情/版本页使用菜单码；新建页使用 `:create`；编辑页使用 `:update`；专项操作页使用对应动作码。角色授权时祖先菜单自动补齐，因此拥有动作码的用户必然能看到对应菜单。

无权限时跳转 `/403`，不暴露页面内容。

### 8.4 按钮级控制

提供两种使用方式，默认“隐藏”：

```tsx
// 组件方式
<Permission code="system:user:create">
  <Button>新建用户</Button>
</Permission>

// Hook 方式
const { hasPermission } = usePermission()
{hasPermission('system:user:delete') && <Button>删除</Button>}
```

规则：

- 无权限时默认**不渲染**按钮，避免用户误以为可操作。
- 如需展示但禁用，使用 `<Permission code="..." mode="disable">`。
- 表格行内操作、批量操作、弹窗内提交按钮全部纳入控制。
- 按钮权限与后端接口权限码保持一致；前端隐藏只是体验优化，安全以服务端为准。

### 8.5 403 页面

- 路由 `/403`，展示“无访问权限”与返回首页按钮。
- 路由守卫拦截、后端返回 HTTP 403 时均可跳转/提示。
- `ApiClient` 增强：HTTP 403 时抛出带 `code=403` 的错误，由页面统一提示“无权限执行该操作”。

### 8.6 需要改造的前端文件

| 文件 | 改造内容 |
|------|----------|
| `app/src/services/api/client.ts` | 增加 HTTP 403 处理；401 保持清除 token 并跳转 |
| `app/src/services/api/auth.ts` | 增加 `getMe`、`getMenus`；更新登录响应类型（含 `expires_in`） |
| `app/src/services/auth.ts` | 导出新接口；Mock 模式同步 |
| `app/src/services/api/system.ts` | 权限类型补充 `type/parent_id/path/icon/sort/visible/status`；新增 `getPermissionTree`、`updateUser`、`resetUserPassword` |
| `app/src/services/mock/system.ts` | 同步新增/调整上述接口的 Mock 实现 |
| `app/src/utils/permission.ts` | 新增前后端一致的通配符匹配函数 |
| `app/src/components/AuthGuard.tsx` | 接入 PermissionProvider，加载用户/权限/菜单 |
| `app/src/components/Permission.tsx` | 新增按钮级权限组件 |
| `app/src/components/PermissionGuard.tsx` | 新增路由守卫 |
| `app/src/contexts/PermissionContext.tsx` | 新增权限上下文 |
| `app/src/layouts/DashboardLayout.tsx` | 菜单改为后端数据驱动；底部用户信息改为当前登录用户 |
| `app/src/App.tsx` | 路由包裹 PermissionGuard；新增 `/403`；`/system` 重定向 |
| `app/src/pages/Login.tsx` | 登录成功后触发权限上下文刷新 |
| `app/src/pages/system/Users.tsx` | 按钮权限控制 + 分配角色 |
| `app/src/pages/system/Roles.tsx` | 按钮权限控制 + 权限树勾选 |
| `app/src/pages/system/Permissions.tsx` | 改为权限树管理（含停用权限，`include_disabled=true`） |
| 各业务模块列表/详情页 | 新建、编辑、删除、发布、测试等按钮接入 `<Permission>` |

---

## 9. 初始权限清单

### 9.1 菜单权限

| 权限码 | 名称 | 路径 | 图标 | 排序 | 父级 |
|--------|------|------|------|------|------|
| `dashboard:menu` | 工作台 | `/` | LayoutDashboard | 10 | - |
| `agent:menu` | Agent管理 | `/agents` | Bot | 20 | - |
| `model:menu` | 模型管理 | `/models` | Brain | 30 | - |
| `prompt:menu` | Prompt管理 | `/prompts` | FileText | 40 | - |
| `knowledge:menu` | 知识库 | `/knowledge` | Database | 50 | - |
| `tool:menu` | 工具管理 | `/tools` | Wrench | 60 | - |
| `conversation:menu` | 对话日志 | `/conversations` | MessageSquare | 70 | - |
| `analytics:menu` | 数据统计 | `/analytics` | BarChart3 | 80 | - |
| `system:menu` | 系统管理 | `/system` | Settings | 90 | - |
| `system:user:menu` | 用户管理 | `/system/users` | - | 91 | `system:menu` |
| `system:role:menu` | 角色管理 | `/system/roles` | - | 92 | `system:menu` |
| `system:permission:menu` | 权限管理 | `/system/permissions` | - | 93 | `system:menu` |
| `system:apikey:menu` | API密钥 | `/system/api-keys` | - | 94 | `system:menu` |
| `system:audit:menu` | 审计日志 | `/system/audit` | - | 95 | `system:menu` |
| `system:alert:menu` | 告警规则 | `/system/alerts` | - | 96 | `system:menu` |
| `system:setting:menu` | 系统配置 | `/system/settings` | - | 97 | `system:menu` |

> `/profile`、`/settings` 为个人页面，不做权限控制，登录即可访问。
> `system:menu` 为容器菜单，前端只做展开/收起，不作为导航链接；直接访问 `/system` 时重定向到第一个可见子菜单。

### 9.2 按钮 / 接口权限

**父级映射规则**：所有按钮权限必须写入 `parent_id`，指向所属模块菜单；否则 6.3 的祖先自动补齐失效。对应关系如下：

| 模块 | 父级菜单 |
|------|----------|
| Agent | `agent:menu` |
| 模型 / 供应商 | `model:menu` |
| Prompt | `prompt:menu` |
| 知识库 | `knowledge:menu` |
| 工具 | `tool:menu` |
| 对话日志 | `conversation:menu` |
| 数据统计 | `analytics:menu` |
| 系统-用户 | `system:user:menu` |
| 系统-角色 | `system:role:menu` |
| 系统-权限 | `system:permission:menu` |
| 系统-API Key | `system:apikey:menu` |
| 系统-审计 | `system:audit:menu` |
| 系统-告警 | `system:alert:menu` |
| 系统-配置 | `system:setting:menu` |

| 模块 | 权限码 | 说明 |
|------|--------|------|
| Agent | `agent:create` | 新建 Agent |
| Agent | `agent:update` | 编辑 Agent |
| Agent | `agent:delete` | 删除 Agent |
| Agent | `agent:start` | 启动 Agent |
| Agent | `agent:stop` | 停止 Agent |
| Agent | `agent:publish` | 发布版本 |
| Agent | `agent:rollback` | 回滚版本 |
| Agent | `agent:test` | 调试运行（后端接口待实现） |
| Agent | `agent:monitor:view` | 查看监控 |
| 模型 | `model:create` | 新建模型 |
| 模型 | `model:update` | 编辑模型 |
| 模型 | `model:delete` | 删除模型 |
| 模型 | `model:provider:manage` | 供应商管理 |
| 模型 | `model:test` | 连接测试 |
| Prompt | `prompt:create` | 新建 Prompt |
| Prompt | `prompt:update` | 编辑 Prompt |
| Prompt | `prompt:delete` | 删除 Prompt |
| Prompt | `prompt:publish` | 发布 |
| Prompt | `prompt:rollback` | 回滚版本 |
| Prompt | `prompt:test` | 测试 |
| 知识库 | `knowledge:create` | 新建知识库 |
| 知识库 | `knowledge:update` | 编辑/配置 |
| 知识库 | `knowledge:delete` | 删除知识库 |
| 知识库 | `knowledge:upload` | 上传文档 |
| 知识库 | `knowledge:document:delete` | 删除文档 |
| 知识库 | `knowledge:document:retry` | 重试文档处理 |
| 知识库 | `knowledge:segment:manage` | 管理分段 |
| 知识库 | `knowledge:retrieval:test` | 检索测试 |
| 工具 | `tool:create` | 新建工具 |
| 工具 | `tool:update` | 编辑工具 |
| 工具 | `tool:delete` | 删除工具 |
| 工具 | `tool:test` | 测试工具 |
| 工具 | `tool:enable` | 启用/禁用 |
| 对话 | `conversation:export` | 导出对话 |
| 对话 | `conversation:annotate` | 标注 |
| 统计 | `analytics:export` | 导出报表 |
| 统计 | `analytics:cost:view` | 查看费用分析 |
| 统计 | `analytics:evaluation:view` | 查看效果评估 |
| 系统-用户 | `system:user:create` | 新建用户 |
| 系统-用户 | `system:user:update` | 编辑用户 |
| 系统-用户 | `system:user:delete` | 删除用户 |
| 系统-用户 | `system:user:assign-role` | 分配角色 |
| 系统-用户 | `system:user:reset-password` | 重置密码 |
| 系统-角色 | `system:role:create` | 新建角色 |
| 系统-角色 | `system:role:update` | 编辑角色 |
| 系统-角色 | `system:role:delete` | 删除角色 |
| 系统-角色 | `system:role:assign-permission` | 分配权限 |
| 系统-权限 | `system:permission:create` | 新建权限 |
| 系统-权限 | `system:permission:update` | 编辑权限 |
| 系统-权限 | `system:permission:delete` | 删除权限 |
| 系统-API Key | `system:apikey:create` | 新建密钥 |
| 系统-API Key | `system:apikey:update` | 编辑密钥 |
| 系统-API Key | `system:apikey:delete` | 删除密钥 |
| 系统-审计 | `system:audit:view` | 查看审计日志 |
| 系统-审计 | `system:audit:export` | 导出审计日志 |
| 系统-告警 | `system:alert:create` | 新建告警规则 |
| 系统-告警 | `system:alert:update` | 编辑告警规则 |
| 系统-告警 | `system:alert:delete` | 删除告警规则 |
| 系统-配置 | `system:setting:update` | 修改系统配置 |

### 9.3 角色初始化

| 角色 | code | 权限范围 |
|------|------|----------|
| 超级管理员 | `admin` | `is_system=true`、`is_superuser=true`，全部权限 |
| 运营人员 | `operator` | 工作台、Agent、Prompt、知识库、对话、统计菜单；对应 create/update/test/upload 等操作；无系统管理 |
| 只读访客 | `viewer` | 全部业务菜单（只读）；无写操作、无系统管理 |

> 默认绑定策略见 6.4.3：全新库由 `init_data.py` 写入；已有库由一次性数据迁移写入。仅当角色尚无任何非兼容权限绑定时才写入默认值，不覆盖管理员的自定义配置。迁移完成后必须断言 `operator`/`viewer` 至少拥有对应菜单权限。

---

## 10. 非功能需求

| 类别 | 要求 |
|------|------|
| 性能 | 单次鉴权在现有 3 条查询内完成；菜单树接口 ≤ 100ms（本地 SQLite） |
| 安全 | JWT 密钥环境变量化；日志脱敏；密码 bcrypt；401/403 语义正确；不向前端返回密码哈希 |
| 兼容 | 现有登录页、用户/角色/权限页面保持可用；旧权限码继续生效 |
| 可维护 | 权限码集中定义；路由-权限映射可枚举；权限树支持后台维护 |
| 可观测 | 鉴权失败记录 warn 日志（不含 token）；403 响应包含请求路径（便于排查） |
| 数据一致性 | 删除角色/权限前检查引用；菜单父级禁用时子级不返回；权限码唯一 |

---

## 11. 验收标准

### 11.1 认证

- [ ] 正确账号 + 正确密码 + 正确验证码 → 登录成功，返回 `access_token`、`expires_in=1800`。
- [ ] 验证码错误 → 10002；**验证码不被消费，允许在同一有效期内重试**。
- [ ] 验证码过期/不存在 → 10001。
- [ ] 验证码校验成功后再次使用 → 10001（已消费）。
- [ ] 用户名不存在与密码错误 → 均返回 10003，提示一致。
- [ ] 禁用账号登录 → 10004。
- [ ] 无 token / 非法 token / 过期 token 访问受保护接口 → 均为 HTTP 401 且响应体为 `{code:401, message:..., data:null}`（不能是 FastAPI 默认 `{"detail":...}`）。
- [ ] 过期 token 访问 → 前端自动清理并跳转登录页。
- [ ] 服务端日志不包含 token 字符串、验证码明文、密码/哈希。
- [ ] 登录响应中的 `hashed_password` 不出现在任何接口响应中。

### 11.2 授权

- [ ] admin 登录后看到全部菜单，所有按钮可见。
- [ ] operator 登录后只看到已授权菜单；系统管理不显示。
- [ ] viewer 登录后业务菜单可见，但新建/编辑/删除按钮不可见。
- [ ] 直接访问未授权路由 → `/403`。
- [ ] 访问 `/system` → 重定向到第一个可见子菜单，不出现“页面开发中”。
- [ ] 绕过前端调用未授权接口 → HTTP 403。
- [ ] 超级管理员调用任意接口均放行。
- [ ] `agent:*` 通配符：后端放行、前端菜单/按钮可见，二者结果一致。
- [ ] 停用权限（`status=false`）不出现在 `/auth/me`，前端不显示对应按钮，后端鉴权拒绝。
- [ ] 角色权限变更后，用户刷新页面生效。
- [ ] 菜单父级容器在无可见子菜单时不显示。

### 11.3 管理功能与防提权

- [ ] 权限管理页可查看权限树，新增/编辑/删除菜单与按钮权限；按钮必须挂到正确的父级菜单。
- [ ] 删除存在子级的权限被拒绝并提示（30004）。
- [ ] 删除被角色引用的权限被拒绝并提示（30002）。
- [ ] 父级改为自身/后代被拒绝（30007）。
- [ ] 角色管理页可勾选权限树并保存，保存后角色权限正确；祖先菜单自动补齐。
- [ ] 兼容权限（`visible=false`）在分配树中可见且保存后不丢失。
- [ ] 用户管理页可分配角色，用户重新登录后菜单/按钮变化正确。
- [ ] 系统内置角色（`is_system=true`，如 admin）不可删除、不可改 code。
- [ ] 删除被用户引用的角色被拒绝（20002）。
- [ ] 非超管用户不能给自己分配 admin 角色（403）。
- [ ] 非超管用户不能修改自己的角色（403）。
- [ ] 非超管用户不能授予自己没有的权限（403）。
- [ ] 非超管用户不能删除目标角色中自己没有的权限（403）。
- [ ] 非超管用户不能把权限超出自己的角色分配给别人（403）。
- [ ] 内置 `admin` 角色的权限仅超级管理员可编辑。
- [ ] 权限管理页能看到停用权限，并重新启用或删除。
- [ ] 任何用户不能修改自己的 `is_superuser`；非超管不能修改他人的 `is_superuser`。
- [ ] 不能删除当前登录用户（10008）。
- [ ] 不能删除最后一个超级管理员（10009）。
- [ ] 不能取消最后一个超级管理员的超管标记。
- [ ] 普通用户管理接口返回的错误码与 15.1 一致（用户不存在=10005，角色不存在=20001，权限不存在=30001，不再出现 30001 表示用户不存在的情况）。

### 11.4 迁移与回归

- [ ] 空库启动：创建表、种子数据、可登录，`admin/123456` 正常。
- [ ] 已有库（`alembic_version` 在基线 `d858feccac09`）：执行 `upgrade head` 后新字段存在、旧角色权限完成映射、可登录。
- [ ] 已有库缺少 `alembic_version`：先 stamp 基线再 upgrade，不出现 `no such column`。
- [ ] 迁移脚本重复执行不报错、不产生重复关联。
- [ ] SQLite 下 `PRAGMA foreign_keys=ON` 生效：删除被引用角色/权限被拒绝。
- [ ] MySQL 环境（或 CI 容器）执行同一迁移成功。
- [ ] 登录页验证码图片正常显示。
- [ ] 用户/角色/权限现有 CRUD 功能不回归。
- [ ] `start.bat` 一键启动后，RBAC 功能可用。

### 11.5 建议的自动化测试矩阵

| 用例组 | 覆盖 |
|--------|------|
| `test_auth.py` | 登录成功/失败、验证码一次性、禁用账号、401 包体、日志脱敏 |
| `test_permission_match.py` | `*`、`prefix:*`、精确匹配；前后端算法一致性（可用同一组样例数据） |
| `test_require_permission.py` | 有权限/无权限/超管、停用权限、any-of |
| `test_role_assign.py` | 祖先补齐、全量覆盖、兼容权限保留、非法权限 ID |
| `test_escalation.py` | 自我提权、越权授予、最后一个超管、内置角色 |
| `test_route_coverage.py` | 遍历 `app.routes`，所有路由均在白名单或声明权限码 |
| `test_migrations.py` | 空库/基线库/缺版本库三种启动路径 |

---

## 12. 实施计划

| 阶段 | 内容 | 产出 |
|------|------|------|
| M1 后端模型与认证 | permissions/roles 扩展、迁移、旧码映射、种子数据、错误码统一、JWT 安全整改、`/auth/me`、`/auth/me/menus` | 数据库可用，接口可返回权限/菜单 |
| M2 后端鉴权 | `require_permission`、全接口接入、路由覆盖检查、401/403 异常语义、防提权校验、引用检查、权限/角色/用户接口完善 | 越权调用被拦截，提权路径被封堵 |
| M3 前端权限框架 | PermissionContext、通配符匹配工具、菜单过滤、路由守卫、`<Permission>`、403 页面、API 类型/Mock 同步 | 菜单/按钮按权限渲染 |
| M4 管理页与业务页接入 | 权限树管理、角色分配、用户分配、各模块按钮接入 | 端到端可用 |
| M5 测试与验收 | 认证/授权/提权/迁移矩阵测试、页面走查、回归 | 验收清单全部通过 |

---

## 13. 风险与依赖

| 风险 | 影响 | 应对 |
|------|------|------|
| 现有业务接口数量多，权限映射遗漏 | 部分接口仍可越权 | 集中维护路由-权限常量表；5.4 的路由覆盖检查测试保证无遗漏 |
| 前端菜单与后端菜单数据不一致 | 菜单显示异常 | 菜单由后端统一下发；前端路由表仅负责组件映射；父级容器不作为链接 |
| 旧权限码与新权限码并存 | 授权静默失效 | 6.4.2 显式映射旧码→新码；兼容权限在分配树中保留 |
| 角色/权限分配接口被用于自我提权 | 普通管理员获得超管能力 | 5.3 防提权规则 + `test_escalation.py` 用例；服务端强制，不能只靠前端 |
| 错误码整改遗漏 | 前端提示错误、定位困难 | 建立 `error_codes.py` 统一常量；15.1 整改清单逐项验收 |
| 角色权限变更后前端缓存旧数据 | 用户看到过期按钮 | 每次页面加载重新拉取 `/auth/me`；提示用户刷新 |
| JWT 无状态，登出后仍有效 | 安全风险 | 本期接受；后续可升级 Redis 会话/黑名单 |
| JWT 存在 localStorage，存在 XSS 窃取风险 | 账号被盗用 | 严格输出转义、内容安全策略；后续可评估 HttpOnly Cookie |
| SQLite 与 MySQL 行为差异（自增主键、now()、外键） | 迁移失败/数据不一致 | 使用 `with_variant(Integer, "sqlite")`、batch_alter_table、开启 `PRAGMA foreign_keys=ON`；双库测试 |
| bootstrap 在缺 alembic_version 时直接 stamp head | 跳过迁移导致启动失败 | 6.4.4 要求先 stamp 基线再 upgrade；补迁移测试 |

---

## 14. 待确认事项

以下事项不影响本期主体开发，可在评审时确认：

1. `operator` / `viewer` 两个演示角色的具体权限范围是否按 9.3 执行。
2. 权限管理页是否允许修改系统内置菜单的 `code`（建议禁止，仅允许改名称/排序/图标）。
3. 菜单图标是否需要支持后台从图标库选择（建议第一版固定白名单）。
4. 业务模块按钮权限是否一次性全量接入，还是按模块分批上线（建议按 M4 全量接入，避免半成品）。
5. 删除用户采用物理删除还是软删除（建议本期物理删除 + 禁止删除自己/最后一个超管）。

> 已定（Builder Check 结论）：非超管编辑角色权限采用严格子集规则（现有权限与提交权限都不得超出自身权限）；内置 `admin` 角色仅超管可编辑；`/providers` 读操作对 `model:menu`/`model:create`/`model:update` 开放；权限管理页通过 `include_disabled=true` 查看停用权限。以上已写入 5.3/6.3/7.5。

---

## 15. 附录

### 15.1 错误码表

| HTTP | code | 含义 | 前端处理 |
|------|------|------|----------|
| 401 | 401 | 未登录/token 过期 | 清除 token，跳转登录 |
| 403 | 403 | 无权限 | 提示“无权限执行该操作”；路由守卫场景跳 403 页 |
| 200 | 10001 | 验证码不存在或已过期 | 刷新验证码 |
| 200 | 10002 | 验证码错误 | 提示并刷新验证码 |
| 200 | 10003 | 用户名或密码错误 | 提示，不区分账号是否存在 |
| 200 | 10004 | 账号已被禁用 | 提示联系管理员 |
| 200 | 10005 | 用户不存在（管理接口） | 提示 |
| 200 | 10006 | 用户名已存在 | 提示更换 |
| 200 | 10007 | 邮箱已存在 | 提示更换 |
| 200 | 10008 | 不能删除当前登录用户 | 提示 |
| 200 | 10009 | 不能删除最后一个超级管理员 | 提示 |
| 200 | 10010 | 不能取消最后一个超级管理员的超管标记 | 提示 |
| 200 | 20001 | 角色不存在 | 提示 |
| 200 | 20002 | 角色已被用户引用，无法删除 | 提示解除关联 |
| 200 | 20003 | 内置角色不可删除 | 提示 |
| 200 | 20004 | 内置角色不可修改编码 | 提示 |
| 200 | 20005 | 角色编码已存在 | 提示修改编码 |
| 200 | 30001 | 权限不存在 | 提示 |
| 200 | 30002 | 权限已被角色引用，无法删除 | 提示解除关联 |
| 200 | 30003 | 权限编码已存在 | 提示修改编码 |
| 200 | 30004 | 存在子权限，无法删除 | 提示先删除子级 |
| 200 | 30005 | 菜单路径不能为空 | 提示补全 |
| 200 | 30006 | 父级权限不能是按钮/接口类型 | 提示选择菜单作为父级 |
| 200 | 30007 | 父级权限不能指向自身或后代 | 提示重新选择 |

**错误码整改（必须与 RBAC 改造同一批完成）：**

现有代码存在错误码复用与冲突，若不整改，前端会按错误含义提示错误：

| 位置 | 现状 | 整改 |
|------|------|------|
| `src/core/exceptions.py` | `ERR_PERM_NOT_FOUND = 40003` | 移除，统一使用本表 |
| `src/modules/auth/service.py` | 用户不存在返回 10002（与验证码错误冲突） | 改为 10003（统一提示） |
| `src/modules/user/service.py` | 用户不存在用 30001、角色不存在用 30002 | 改为 10005 / 20001 |
| `src/modules/permission/service.py` | 权限码已存在用 30001 | 改为 30003 |

建议新增 `src/core/error_codes.py` 集中定义全部错误码常量，服务层禁止散落数字字面量；前端在 `app/src/services/api/errors.ts` 统一映射提示文案。

### 15.2 术语

| 术语 | 说明 |
|------|------|
| RBAC | 基于角色的访问控制（Role-Based Access Control） |
| 权限码 | 系统中唯一标识一项能力的字符串，如 `system:user:create` |
| 菜单权限 | `type=menu` 的权限，驱动左侧菜单显示 |
| 按钮权限 | `type=button` 的权限，控制页面操作按钮显隐，同时用于后端接口鉴权 |
| 超管 | `is_superuser=true` 的用户，拥有全部权限 |

---

> 本文档基于 `docs/PROJECT_SPEC.md` 与 2026-12-09 需求对齐结论编写，已于 2026-12-09 评审通过；按用户指定的提交消息提交本地仓库，并推送到 GitHub。
