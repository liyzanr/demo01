# 认证模块（Auth）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成账号 + 密码 + 验证码登录、JWT 30 分钟会话、当前用户/菜单查询、统一 401 语义与认证安全整改。

**Architecture:** 沿用现有 `auth`、`captcha` 模块与 JWT 工具。新增 `/auth/me`、`/auth/me/menus`；菜单数据由 permission 模块的菜单树服务提供。JWT 只携带 `sub/username/email/exp/iat`，权限在每次请求时从数据库加载。

**Tech Stack:** FastAPI、Pydantic v2、SQLAlchemy 2.0 async、PyJWT、bcrypt、Pillow/captcha、fakeredis/Redis。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 4、7.1、15.1 节）

## Global Constraints

- JWT 有效期 1800 秒；算法 HS256；密钥从 `settings.JWT_SECRET` 读取。
- 验证码 4 位、TTL 300 秒、大小写不敏感、校验成功后立即删除。
- 用户名不存在与密码错误统一返回 10003，禁止账号枚举。
- 禁止日志输出 token、密码、密码哈希、验证码明文。
- 401 必须返回 `{code:401, message, data:null}`；不得出现 FastAPI 默认 `{"detail":...}`。
- 生产环境启用 HTTPS、CORS 受信来源白名单、关闭或保护 `/docs` 与 `/openapi.json`。
- 403 响应包含请求路径；鉴权失败 warn 日志不含 token。
- 计划不含实现代码；任务只描述文件、接口、行为与测试。

## Review Focus

1. 缺少 `Authorization` 头时是否仍返回统一 401 包体。
2. 过期/非法 token 是否返回 401 而不是 500 或 200。
3. 验证码错误不消费、成功即消费，重试语义是否正确。
4. 登录日志是否仍泄露 token 或验证码明文。
5. 超管 `/auth/me` 是否返回 `["*"]`，普通用户是否只返回启用权限。

---

## 1. 概要设计

### 1.1 模块职责

- 登录：验证码校验、用户/密码校验、禁用校验、更新 `last_login`、签发 JWT。
- 验证码：生成、存储、校验、一次性消费。
- 当前用户：`/auth/me` 返回用户、角色、权限码；`/auth/me/menus` 返回可见菜单树。
- 登出：前端清除 token；服务端可选 no-op。
- 认证语义：401/403、错误码、日志脱敏。
- 前端：登录页对接、token 存储、登录成功后触发权限上下文刷新。

### 1.2 模块边界与依赖

| 依赖 | 说明 |
|------|------|
| `permission` 模块 | 提供 `PermissionService.get_user_menu_tree(user)` 与权限码集合 |
| `user` 模块 | 提供用户查询、角色关联（`lazy="selectin"`） |
| `captcha` 模块 | 验证码生成/校验 |
| `core/exceptions.py` | 统一 BizException → HTTP 401/403/200 映射 |
| `core/permissions.py` | 菜单授权判断使用 `permission_matches` |

### 1.3 文件结构

| 文件 | 责任 |
|------|------|
| `src/modules/auth/api.py` | 登录、`/auth/me`、`/auth/me/menus`、可选 `/auth/logout` |
| `src/modules/auth/service.py` | 登录编排、当前用户/菜单组装 |
| `src/modules/auth/schema.py` | `LoginRequest`、`TokenResponse(expires_in)`、`CurrentUserRead`、`MenuNode` |
| `src/modules/captcha/service.py` | 验证码生成/校验；移除明文日志 |
| `src/utils/jwt_utils.py` | JWT 编解码；移除 payload/token 打印 |
| `src/core/deps.py` | `oauth2_scheme(auto_error=False)`、`get_current_user` |
| `src/core/config.py` | 新增 `JWT_SECRET` 配置 |
| `src/core/exceptions.py` | 401/403 映射真实 HTTP 状态；403 包体含请求路径 |
| `src/main.py` | CORS 白名单、生产环境 docs/openapi 开关 |
| `app/src/pages/Login.tsx` | 登录成功后加载权限上下文 |
| `app/src/services/api/auth.ts` | `getMe`、`getMenus`、登录响应类型 |
| `app/src/services/mock/auth.ts` | Mock 模式同步 |

### 1.4 跨模块接口契约

| 接口 | 来源 | 说明 |
|------|------|------|
| `PermissionService.get_user_permission_codes(user) -> set[str]` | permission | 普通用户启用权限码并集 |
| `PermissionService.get_user_menu_tree(user) -> list[MenuNode]` | permission | 可见菜单树 |
| `permission_matches(owned, required) -> bool` | `core/permissions.py` | 菜单授权判断 |
| `BizException(401/403)` | `core/exceptions.py` | 统一认证/授权失败 |

---

## 2. 详细设计

### 2.1 用例清单

| 用例 | 参与者 | 目标 |
|------|--------|------|
| UC-A1 | 未登录用户 | 使用账号 + 密码 + 验证码登录 |
| UC-A2 | 未登录用户 | 获取图形验证码 |
| UC-A3 | 已登录用户 | 刷新页面后恢复用户/权限/菜单 |
| UC-A4 | 已登录用户 | 登出并清除本地会话 |
| UC-A5 | 任意请求 | 统一处理 401/403 |

### 2.2 UC-A1 登录

**前置条件**：用户已获取验证码；账号存在且启用。

**接口**：`POST /api/v1/auth/login`

**请求**：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `username` | string | 是 | 用户名 |
| `password` | string | 是 | 明文密码 |
| `captcha_key` | string | 是 | 验证码 UUID |
| `captcha_code` | string | 是 | 用户输入 |

**响应**：`{access_token, token_type:"bearer", expires_in:1800}`。

**主流程**：

1. 校验验证码。失败 10001/10002；失败不删除，成功删除。
2. 查询用户；不存在或密码错误统一 10003。
3. `is_active=false` → 10004。
4. 更新 `last_login`。
5. 签发 JWT（30 分钟）。

**异常**：验证码过期、验证码错误、账号或密码错误、账号禁用、数据库异常（500）。

```mermaid
sequenceDiagram
  participant B as 登录页
  participant C as ApiClient
  participant A as AuthRouter
  participant S as AuthService
  participant CS as CaptchaService
  participant R as Redis
  participant U as UserRepo
  participant D as DB
  participant J as JWT
  B->>C: POST /auth/login {username,password,captcha}
  C->>A: HTTP 请求
  A->>S: login(LoginRequest)
  S->>CS: verify_captcha(key, code)
  CS->>R: GET captcha:{key}
  alt 不存在/过期
    CS-->>S: BizException(10001)
  else 值不匹配
    CS-->>S: BizException(10002)
  else 匹配
    CS->>R: DEL captcha:{key}
  end
  S->>U: get_by_username(username)
  U->>D: SELECT user
  alt 用户不存在或 bcrypt 校验失败
    S-->>A: BizException(10003)
  else 禁用
    S-->>A: BizException(10004)
  else 正常
    S->>D: UPDATE last_login
    S->>J: encode(sub,username,email)
    J-->>S: access_token
    S-->>A: TokenResponse(expires_in=1800)
  end
  A-->>C: {code,message,data}
  C-->>B: 保存 token / 展示错误
```

### 2.3 UC-A2 获取验证码

**接口**：`GET /api/v1/captcha` → `{key, image:"data:image/png;base64,..."}`。

```mermaid
sequenceDiagram
  participant B as 登录页
  participant A as CaptchaRouter
  participant CS as CaptchaService
  participant R as Redis
  B->>A: GET /captcha
  A->>CS: create_captcha()
  CS->>CS: 生成 4 位 code + uuid
  CS->>R: SET captcha:{uuid}=code EX 300
  CS->>CS: 生成 PNG + base64
  CS-->>A: CaptchaRead(key,image)
  A-->>B: {code:200,data:{key,image}}
```

**规则**：去除易混淆字符 0/1/5；校验大小写不敏感；独立 `POST /captcha` 复用同一 service。

### 2.4 UC-A3 当前用户与菜单

**接口**：

- `GET /api/v1/auth/me` → 用户、角色、`permissions`。
- `GET /api/v1/auth/me/menus` → 菜单树。

**规则**：

- 普通用户权限 = 所有角色下 `status=true` 的权限码并集。
- 超管返回 `permissions:["*"]`，菜单返回全部启用项。
- 菜单只返回 `type=menu AND status=true AND visible=true` 且已授权项；父级容器只要有可见子菜单就返回。
- 菜单授权判断使用 `permission_matches`，与后端鉴权一致。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant G as AuthGuard
  participant A as AuthRouter
  participant PS as PermissionService
  participant U as get_current_user
  participant D as DB
  B->>G: 刷新/进入受保护路由
  G->>A: GET /auth/me (Bearer)
  A->>U: 解析 token + 加载 user/roles/permissions
  U->>D: SELECT user + roles + permissions
  U-->>A: User
  A->>PS: get_user_permission_codes(user)
  PS-->>A: ["*"] 或 [codes...]
  A-->>G: CurrentUserRead
  G->>A: GET /auth/me/menus
  A->>PS: get_user_menu_tree(user)
  PS->>D: SELECT menu permissions
  PS-->>A: MenuNode[]
  A-->>G: 菜单树
  G-->>B: 写入 PermissionContext，渲染页面
```

### 2.5 UC-A4 登出

- 前端删除 `localStorage.access_token`，清空 PermissionContext，跳转 `/login`。
- 服务端 `POST /auth/logout` 可选，仅返回成功；本期不做 token 黑名单。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant G as AuthGuard
  participant C as ApiClient
  B->>G: 点击退出
  G->>C: 清除 token
  G->>G: 清空用户/权限/菜单状态
  G-->>B: 跳转 /login
  opt 可选
    G->>C: POST /auth/logout
    C-->>G: {code:200}
  end
```

### 2.6 UC-A5 统一 401/403

- `OAuth2PasswordBearer(auto_error=False)`；`get_current_user` 捕获无 token/非法/过期，抛 `BizException(401)`。
- 全局异常处理器：`BizException(401/403)` 返回真实 HTTP 401/403；其他业务码返回 HTTP 200。
- 前端 `ApiClient`：401 清 token 跳登录；403 抛带 `code=403` 的错误。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant C as ApiClient
  participant R as Router
  participant U as get_current_user
  participant E as 异常处理器
  B->>C: 请求（无/坏/过期 token）
  C->>R: HTTP
  R->>U: 解析 token
  U-->>R: BizException(401)
  R->>E: 处理异常
  E-->>C: HTTP 401 {code:401,message,data:null}
  C->>C: 清除 token
  C-->>B: 跳转 /login
```

---

## 3. 接口契约汇总

| 方法 | 路径 | 权限 | 请求 | 响应 |
|------|------|------|------|------|
| POST | `/auth/login` | 公开 | LoginRequest | TokenResponse |
| GET | `/captcha` | 公开 | — | CaptchaRead |
| POST | `/captcha` | 公开 | CaptchaVerifyRequest | boolean |
| GET | `/auth/me` | 登录即可 | — | CurrentUserRead |
| GET | `/auth/me/menus` | 登录即可 | — | MenuNode[] |
| POST | `/auth/logout` | 登录即可 | — | boolean（可选） |

**CurrentUserRead**：`id`、`username`、`email`、`is_superuser`、`roles[{id,code,name}]`、`permissions[string]`。

**MenuNode**：`id`、`code`、`name`、`path`、`icon`、`sort`、`children[]`。

---

## 4. 实施任务

### Task A1: JWT 安全整改与错误码

**Files:**
- Modify: `src/utils/jwt_utils.py`、`src/core/deps.py`、`src/core/config.py`、`src/core/exceptions.py`
- Test: `test/test_jwt.py`、`test/test_auth_errors.py`

**Interfaces:**
- Produces: `settings.JWT_SECRET`；`get_current_user` 统一抛 `BizException(401)`。

- [ ] 编写测试：无 token/非法 token/过期 token 均返回 HTTP 401 + `{code:401}`。
- [ ] 运行 `pytest test/test_auth_errors.py -v`，确认失败。
- [ ] 移除 JWT payload/token 打印；密钥改读配置；`oauth2_scheme(auto_error=False)`；异常处理器映射 401/403。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task A2: 登录与验证码整改

**Files:**
- Modify: `src/modules/auth/service.py`、`src/modules/auth/schema.py`、`src/modules/captcha/service.py`
- Test: `test/test_auth_login.py`

- [ ] 编写测试：验证码错误 10002 不消费、成功消费；用户不存在/密码错误均 10003；禁用 10004；登录成功 `expires_in=1800`；日志不含 token/验证码明文。
- [ ] 运行测试，确认失败。
- [ ] 调整错误码、响应字段；删除明文 `print` 与 `logger.info(token)`。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task A3: 当前用户与菜单接口

**Files:**
- Modify: `src/modules/auth/api.py`、`src/modules/auth/service.py`、`src/modules/auth/schema.py`
- Depends: `permission-plan.md` 的 `PermissionService.get_user_menu_tree`
- Test: `test/test_auth_me.py`

- [ ] 编写测试：普通用户权限只含 `status=true`；超管为 `["*"]`；菜单树只含已授权可见项；父级容器规则。
- [ ] 运行测试，确认失败。
- [ ] 实现 `/auth/me`、`/auth/me/menus` 的路由与组装逻辑。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task A4: 前端登录对接

**Files:**
- Modify: `app/src/pages/Login.tsx`、`app/src/services/api/auth.ts`、`app/src/services/mock/auth.ts`
- Depends: `frontend-rbac-plan.md` 的 PermissionContext
- Test: 手工走查 + `npm.cmd run build`

- [ ] 更新登录响应类型（`expires_in`）；新增 `getMe`、`getMenus`。
- [ ] 登录成功后触发 PermissionContext 刷新，失败展示业务错误。
- [ ] Mock 模式返回超管演示数据。
- [ ] 运行 `npm.cmd run build`，确认通过。
- [ ] 手工验证登录、错误提示、刷新恢复。
- [ ] 按用户指定消息提交。

### Task A5: 生产安全配置与可观测

**Files:**
- Modify: `src/main.py`、`src/core/config.py`、`src/core/exceptions.py`、`.env.example`
- Test: `test/test_security_config.py`

- [ ] 编写测试：生产配置下 `/docs`、`/openapi.json` 不可匿名访问；CORS 仅允许配置来源；403 包体包含请求路径；鉴权失败 warn 日志不含 token。
- [ ] 运行测试，确认失败。
- [ ] 增加 `CORS_ORIGINS`、`ENABLE_DOCS` 等配置；异常处理器追加 `path`；鉴权失败使用 warn 日志。
- [ ] 运行测试，确认通过。
- [ ] 在部署说明中注明 HTTPS 要求。
- [ ] 按用户指定消息提交。

---

## 5. 测试与验收

| 用例 | 断言 |
|------|------|
| 正确登录 | 200，token 可用，`expires_in=1800` |
| 验证码错误 | 10002，验证码可重试 |
| 验证码复用 | 成功一次后再用返回 10001 |
| 用户不存在/密码错误 | 均 10003，提示一致 |
| 禁用账号 | 10004 |
| 无/坏/过期 token | HTTP 401，统一包体 |
| 日志脱敏 | 无 token/验证码明文 |
| 生产安全 | docs/openapi 关闭或保护；CORS 白名单；403 含 path |
| `/auth/me` | 普通用户仅启用权限；超管 `["*"]` |
| `/auth/me/menus` | 菜单按权限过滤、父级容器规则正确 |

## 6. 风险

| 风险 | 应对 |
|------|------|
| 现有前端 401 逻辑依赖 HTTP 状态 | 先改后端异常处理器，再改前端 |
| `/auth/me` 与 `/users/me` 重复 | 保留兼容接口，前端统一用 `/auth/me` |
| 菜单树依赖 permission 模块未完成 | 按总览顺序先执行 permission 计划 |
| 日志整改遗漏 | 全仓 grep token/captcha 打印点，测试断言 |
