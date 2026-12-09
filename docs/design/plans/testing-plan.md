# 测试与验收（Testing & Acceptance）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立 RBAC V2 的后端自动化测试、路由覆盖检查、三类迁移路径测试与前端手工验收清单，逐条对应 PRD 第 11 节验收标准。

**Architecture:** 后端使用 pytest + pytest-asyncio + httpx/ASGITransport；测试数据库使用独立 SQLite 临时文件或内存库，每个用例重置种子。前端暂无 Vitest，本期以 `npm.cmd run build` + 三角色手工走查为主，后续可引入 Vitest/Playwright。

**Tech Stack:** pytest、pytest-asyncio、httpx、SQLAlchemy async、SQLite、FastAPI TestClient/ASGITransport、npm build。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 11 节验收标准）

## Global Constraints

- 测试不依赖真实 Redis/MinIO：使用 fakeredis；MinIO 相关异常不影响鉴权测试。
- 每个测试用例独立数据库/事务，禁止跨用例污染。
- 路由覆盖测试必须遍历真实 `app.routes`，白名单集中维护。
- 迁移测试必须覆盖空库、基线库、缺 `alembic_version` 三路径。
- 测试日志不得包含 token/验证码明文。
- 计划不含实现代码。

## Review Focus

1. 测试是否真的覆盖“无 token/坏 token/过期 token”三种 401。
2. 是否覆盖非超管自我提权、删除自己、最后一个超管。
3. 是否覆盖停用权限、兼容权限、祖先补齐。
4. 迁移测试是否真的执行 upgrade，而不是只建表。
5. 前端验收是否覆盖 admin/operator/viewer 三种账号与 `/system` 重定向。

---

## 1. 概要设计

### 1.1 测试分层

| 层 | 工具 | 范围 |
|----|------|------|
| 单元测试 | pytest | 匹配函数、JWT、密码、错误码 |
| 接口测试 | pytest + httpx/ASGITransport | 认证、权限、角色、用户、权限 CRUD |
| 覆盖检查 | pytest | `app.routes` 权限声明完整性 |
| 迁移测试 | pytest + Alembic | 三路径、SQLite/MySQL |
| 前端构建 | `npm.cmd run build` | 类型检查 + 生产构建 |
| 前端验收 | 手工走查 | 菜单、路由、按钮、403、刷新恢复 |

---

## 2. 详细设计

### 2.1 测试环境与夹具

#### 2.1.1 数据库夹具

- 使用临时 SQLite 文件（`tmp_path`），每个测试模块初始化 schema + 最小种子。
- 种子包含：admin（superuser）、operator、viewer；权限树最小集；一个自定义角色。
- 事务回滚或重建，保证隔离。

#### 2.1.2 认证夹具

- `admin_token`、`operator_token`、`viewer_token`：通过登录 service 或直接签发测试 token。
- 过期 token：构造 `exp` 过去的 JWT。
- 坏 token：随机字符串。

#### 2.1.3 测试执行序列

```mermaid
sequenceDiagram
  participant T as pytest
  participant F as fixtures
  participant DB as 临时 SQLite
  participant APP as FastAPI app
  participant C as httpx
  T->>F: 初始化 DB + 种子
  F->>DB: create_all + seed
  T->>APP: 创建 ASGITransport 客户端
  T->>C: 发起请求（含/不含 token）
  C->>APP: HTTP
  APP->>DB: 鉴权/业务
  APP-->>C: 响应
  C-->>T: 断言 code/status/日志
```

---

### 2.2 测试用例矩阵

#### 2.2.1 认证（`test/test_auth_login.py`、`test/test_auth_errors.py`、`test/test_auth_me.py`、`test/test_security_config.py`）

| 用例 | 断言 |
|------|------|
| 正确登录 | 200，token 可用，`expires_in=1800` |
| 验证码错误 | 10002，验证码未消费 |
| 验证码复用 | 成功一次后 10001 |
| 用户不存在/密码错误 | 均 10003 |
| 禁用账号 | 10004 |
| 无 token | HTTP 401，`{code:401}` |
| 坏 token | HTTP 401，`{code:401}` |
| 过期 token | HTTP 401，`{code:401}` |
| 日志脱敏 | caplog 不含 token/验证码 |
| 生产安全（`test_security_config.py`） | docs/openapi 关闭或保护；CORS 白名单；403 包体含 path |
| `/auth/me` | 普通用户仅启用权限；超管 `["*"]` |
| `/auth/me/menus` | 只含已授权可见菜单；父级容器规则 |

#### 2.2.2 匹配与鉴权（复用 `test/test_permission_match.py`、`test/test_require_permission.py`）

| 用例 | 断言 |
|------|------|
| `*` | 任意 required 通过 |
| `agent:*` | `agent:create`/`agent:menu` 通过 |
| 精确匹配 | 非同名不通过 |
| 停用权限 | 不参与鉴权 |
| any-of | 任一命中通过 |
| 超管 | 全部通过 |
| 无权限 | HTTP 403 |

#### 2.2.3 权限 CRUD（`test/test_permission_crud.py`）

| 用例 | 断言 |
|------|------|
| 树组装 | parent/children/sort 正确 |
| include_disabled | 默认不含，true 含 |
| legacy 标记 | `visible=false` 标记 legacy |
| 重复 code | 30003 |
| 菜单缺 path | 30005 |
| 父级为按钮 | 30006 |
| 父级循环 | 30007 |
| 删除有子级 | 30004 |
| 删除被引用 | 30002 |

#### 2.2.4 角色（`test/test_role_crud.py`、`test/test_role_assign.py`、`test/test_escalation.py`）

| 用例 | 断言 |
|------|------|
| 内置角色 | 不可删除/改 code |
| 被用户引用 | 删除 20002 |
| 重复角色 code | 20005 |
| 仅 assign-role 读取 `/roles/` | 200，any-of 生效 |
| 分配权限 | 祖先菜单写入 |
| 兼容权限 | 保存不丢失 |
| 停用权限 | 提交拒绝 |
| 非超管授予越权权限 | 403 |
| 非超管删除自己没有的权限 | 403 |
| 非超管编辑 admin | 403 |

#### 2.2.5 用户（`test/test_user_update.py`、`test/test_user_roles.py`、`test/test_user_delete.py`）

| 用例 | 断言 |
|------|------|
| 用户名/邮箱重复 | 10006/10007 |
| 用户不存在（管理接口） | 10005 |
| 角色不存在 | 20001 |
| 修改 is_superuser | 仅超管且非本人 |
| 取消最后一个超管标记 | 10010 |
| 修改自己角色 | 403 |
| 非超管分配 admin | 403 |
| 越权角色分配 | 403 |
| 重置密码 | 新密码可登录，响应无哈希 |
| 删除自己 | 10008 |
| 删除最后超管 | 10009 |
| 非超管删超管 | 403 |

#### 2.2.6 路由覆盖（`test/test_route_coverage.py`）

- 遍历 `app.routes`。
- 白名单：公开 + 登录即可。
- 非白名单路由必须挂载权限码；缺失时输出路由清单并失败。

#### 2.2.7 迁移（`test/test_migrations.py`、`test/test_bootstrap_paths.py`）

| 用例 | 断言 |
|------|------|
| 空库 | upgrade/create_all 后可登录 |
| 基线库 | upgrade 后新字段/映射完成 |
| 缺 alembic_version | stamp 基线 + upgrade，无 no such column |
| 重复执行 | 幂等 |
| SQLite 外键 | 删除被引用拒绝 |
| MySQL（CI 可选） | 同一迁移成功 |

#### 2.2.8 前端验收（手工）

| 场景 | 步骤 | 预期 |
|------|------|------|
| admin | 登录 | 全部菜单/按钮可见 |
| operator | 登录 | 无系统管理；业务按钮按授权 |
| viewer | 登录 | 业务菜单可见；写按钮隐藏 |
| 未授权 URL | 直接访问 `/system/users` | 跳 `/403` |
| 越权接口 | Postman 调 `POST /agents` | HTTP 403 |
| 刷新恢复 | 刷新页面 | 菜单/按钮保持正确 |
| `/system` | 直接访问 | 重定向第一个可见子菜单 |
| 停用权限 | 管理员停用按钮权限 | 用户刷新后按钮消失 |
| 角色变更 | 给 operator 加删除权限 | operator 刷新后出现按钮 |

---

#### 2.2.9 错误码整改（`test/test_error_codes.py`，由 permission P5 交付）

| 用例 | 断言 |
|------|------|
| 登录用户不存在 | 10003 |
| 管理接口用户不存在 | 10005 |
| 用户名/邮箱冲突 | 10006/10007 |
| 角色不存在 | 20001 |
| 角色编码冲突 | 20005 |
| 权限不存在 | 30001 |
| 权限码冲突 | 30003 |
| 旧常量 `ERR_PERM_NOT_FOUND=40003` | 已移除，不再返回 |

---

### 2.3 验收标准映射

| PRD 验收节 | 覆盖测试 |
|------------|----------|
| 11.1 认证 | `test_auth_login.py`、`test_auth_errors.py`、`test_auth_me.py`、`test_permission_match.py` |
| 11.2 授权 | `test_require_permission.py`、前端手工 |
| 11.3 管理/防提权 | `test_role_*`、`test_user_*`、`test_escalation.py`、`test_error_codes.py` |
| 11.4 迁移/回归 | `test_migrations.py`、`test_bootstrap_paths.py` |
| 11.5 测试矩阵 | 本计划第 2.2 节 |

---

## 3. 实施任务

### Task T1: 测试夹具与基础工具

**Files:**
- Create: `test/conftest.py`、`test/factories.py`
- Test: 自检

- [ ] 提供临时 DB、种子用户/角色/权限、三种 token、ASGI 客户端。
- [ ] 提供日志捕获与断言工具。
- [ ] 运行一个冒烟测试，确认夹具可用。
- [ ] 按用户指定消息提交。

### Task T2: 认证与匹配测试

**Files:**
- Create: `test/test_auth_login.py`、`test/test_auth_errors.py`、`test/test_auth_me.py`、`test/test_security_config.py`、`test/test_require_permission.py`
- Reuse: `test/test_permission_match.py`（permission P1 交付）

- [ ] 按 2.2.1/2.2.2 编写用例。
- [ ] 运行 `pytest test/test_auth_login.py test/test_auth_errors.py test/test_auth_me.py test/test_security_config.py test/test_permission_match.py test/test_require_permission.py -v`。
- [ ] 修复实现直至通过。
- [ ] 按用户指定消息提交。

### Task T3: 权限/角色/用户测试

**Files:**
- Create: `test/test_permission_crud.py`、`test/test_role_crud.py`、`test/test_role_assign.py`、`test/test_user_update.py`、`test/test_user_roles.py`、`test/test_user_delete.py`、`test/test_escalation.py`
- Reuse: `test/test_error_codes.py`（permission P5 交付）

- [ ] 按 2.2.3/2.2.4/2.2.5 编写用例。
- [ ] 运行对应测试并修复。
- [ ] 按用户指定消息提交。

### Task T4: 路由覆盖与迁移测试

**Files:**
- Create: `test/test_route_coverage.py`、`test/test_migrations.py`、`test/test_bootstrap_paths.py`

- [ ] 实现路由遍历与白名单断言。
- [ ] 实现三路径迁移测试。
- [ ] 运行测试并修复。
- [ ] 按用户指定消息提交。

### Task T5: 前端构建与手工验收

**Files:**
- 无源码改动；执行 `npm.cmd run build` 与第 2.2.8 节走查

- [ ] 运行 `cd app && npm.cmd run build`，确认通过。
- [ ] 启动 `start.bat`，按 2.2.8 节逐项走查并记录结果。
- [ ] 修复发现的问题并回归。
- [ ] 按用户指定消息提交（如有改动）。

---

## 4. 风险

| 风险 | 应对 |
|------|------|
| 测试数据库与生产 SQLite 行为差异 | 使用文件型 SQLite + PRAGMA foreign_keys=ON |
| 前端无测试框架 | 本期构建 + 手工；后续引入 Vitest |
| 迁移测试依赖 MySQL 环境 | CI 可选容器；本地至少 SQLite 三路径 |
| 路由覆盖白名单过宽 | 白名单集中常量，评审时逐条确认 |
