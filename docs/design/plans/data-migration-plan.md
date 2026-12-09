# 数据迁移与种子数据（Data Migration）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 RBAC V2 的数据库结构迁移、旧权限码映射、默认角色绑定与 `bootstrap_db.py` 三路径修复，保证 SQLite/MySQL 均可重复执行。

**Architecture:** 新增 Alembic 迁移扩展 `permissions`、`roles` 并调整关联表外键；一次性数据迁移完成旧码映射与内置角色默认绑定。`init_data.py` 负责全新库，`bootstrap_db.py` 负责已有库升级，两者不交叉。

**Tech Stack:** Alembic、SQLAlchemy 2.0、SQLite（aiosqlite）、MySQL（asyncmy，可选）、Python 3.13。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 6、9.3、15.1 节）

## Global Constraints

- 新字段必须有 `server_default`：`type='button'`、`sort=0`、`visible=1`、`status=1`、`is_system=0`。
- SQLite 涉及外键/约束变更使用 `op.batch_alter_table`；连接开启 `PRAGMA foreign_keys=ON`。
- 避免 MySQL 特有函数（`now()`）；SQLite 主键使用 `BigInteger().with_variant(Integer,"sqlite")`。
- `DATABASE_URL` 可配置，默认 SQLite；支持通过 `.env` 覆盖 MySQL。
- 迁移与种子必须幂等；旧权限码不删除。
- 计划不含实现代码。

## Review Focus

1. 已有库缺少 `alembic_version` 时是否先 stamp 基线再 upgrade，而不是直接 stamp head。
2. 内置 operator/viewer 是否被重置为默认绑定，而不是继承旧系统权限码。
3. 自定义角色的旧码是否显式映射，兼容权限是否保留。
4. SQLite 外键、非空字段、BigInteger 主键是否可迁移。
5. 空库、基线库、缺版本库三条路径是否都能登录。

---

## 1. 概要设计

### 1.1 模块职责

- 结构迁移：`permissions` 新字段/索引、`roles.is_system`、关联表外键。
- 数据迁移：旧码映射、内置角色重置、自定义角色默认绑定。
- 种子：全新库权限树与三个演示角色。
- 启动引导：`bootstrap_db.py` 三种库状态处理。
- 双库兼容：SQLite 与 MySQL。

### 1.2 文件结构

| 文件 | 责任 |
|------|------|
| `alembic/versions/<rev>_rbac_v2.py` | 结构迁移 + 数据迁移 |
| `alembic/env.py` | 使用可配置 `DATABASE_URL` |
| `src/core/config.py` | 新增 `DATABASE_URL`、`JWT_SECRET` |
| `src/infra/database.py` | SQLite `PRAGMA foreign_keys=ON` |
| `init_data.py` | 全新库权限树/角色种子 |
| `bootstrap_db.py` | 三路径启动引导 |
| `test/test_migrations.py` | 三路径与双库测试 |

---

## 2. 详细设计

### 2.1 结构迁移

**permissions 新增字段**：`type`、`parent_id`、`path`、`icon`、`sort`、`visible`、`status`、`api_method`、`api_path`；索引 `parent_id`、`type`。

**roles 新增**：`is_system`。

**外键调整**：

| 外键 | 行为 |
|------|------|
| `role_permissions.role_id` | CASCADE |
| `role_permissions.permission_id` | RESTRICT |
| `user_roles.user_id` | CASCADE |
| `user_roles.role_id` | RESTRICT |

```mermaid
sequenceDiagram
  participant A as alembic upgrade head
  participant M as 迁移脚本
  participant DB as SQLite/MySQL
  A->>M: 执行结构迁移
  M->>DB: batch_alter_table permissions
  M->>DB: batch_alter_table roles
  M->>DB: 调整关联表外键
  M->>DB: 创建索引
  M-->>A: 结构完成
  A->>M: 执行数据迁移
  M->>DB: upsert 新权限码
  M->>DB: 映射旧码/重置内置角色
  M-->>A: 数据完成
```

### 2.2 旧权限码映射

| 旧码 | 新码 |
|------|------|
| `user:list` | `system:user:menu` |
| `user:create` | `system:user:create` |
| `user:update` | `system:user:update` |
| `user:delete` | `system:user:delete` |
| `role:list` | `system:role:menu` |
| `role:assign` | `system:user:assign-role` |
| `permission:list` | `system:permission:menu` |
| `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` | 保留通配符 |

**内置演示角色**（`admin/operator/viewer`）：重置为 9.3 默认绑定；旧码不映射。理由：旧码是种子数据，不是管理员配置；映射会让 operator 看到系统管理。

**自定义角色**：按表映射旧码；仅在无任何非兼容权限绑定时写入默认绑定。

```mermaid
sequenceDiagram
  participant M as 数据迁移
  participant DB as DB
  M->>DB: 查询角色（code, is_system）
  loop 每个角色
    alt admin/operator/viewer
      M->>DB: 删除旧绑定 + 写入 9.3 默认绑定
    else 自定义角色
      M->>DB: 旧码 → 新码 插入关联
      alt 无非兼容绑定
        M->>DB: 写入默认绑定
      end
    end
  end
  M->>DB: 旧码标记 visible=false, status=true
```

### 2.3 种子清单（执行时逐项落表）

> 以 PRD 9.1/9.2 为唯一来源。Task M3 必须把下列清单写入种子脚本，并在测试中断言“每个 code 存在、type/parent_id/path/sort 正确”。

**菜单种子（16 项）**：

| code | name | path | parent | sort |
|------|------|------|--------|------|
| `dashboard:menu` | 工作台 | `/` | - | 10 |
| `agent:menu` | Agent管理 | `/agents` | - | 20 |
| `model:menu` | 模型管理 | `/models` | - | 30 |
| `prompt:menu` | Prompt管理 | `/prompts` | - | 40 |
| `knowledge:menu` | 知识库 | `/knowledge` | - | 50 |
| `tool:menu` | 工具管理 | `/tools` | - | 60 |
| `conversation:menu` | 对话日志 | `/conversations` | - | 70 |
| `analytics:menu` | 数据统计 | `/analytics` | - | 80 |
| `system:menu` | 系统管理 | `/system` | - | 90 |
| `system:user:menu` | 用户管理 | `/system/users` | `system:menu` | 91 |
| `system:role:menu` | 角色管理 | `/system/roles` | `system:menu` | 92 |
| `system:permission:menu` | 权限管理 | `/system/permissions` | `system:menu` | 93 |
| `system:apikey:menu` | API密钥 | `/system/api-keys` | `system:menu` | 94 |
| `system:audit:menu` | 审计日志 | `/system/audit` | `system:menu` | 95 |
| `system:alert:menu` | 告警规则 | `/system/alerts` | `system:menu` | 96 |
| `system:setting:menu` | 系统配置 | `/system/settings` | `system:menu` | 97 |

**按钮种子（parent_id 指向对应菜单）**：

| 模块 | parent | 权限码 |
|------|--------|--------|
| Agent | `agent:menu` | `agent:create`、`agent:update`、`agent:delete`、`agent:start`、`agent:stop`、`agent:publish`、`agent:rollback`、`agent:test`、`agent:monitor:view` |
| 模型 | `model:menu` | `model:create`、`model:update`、`model:delete`、`model:provider:manage`、`model:test` |
| Prompt | `prompt:menu` | `prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish`、`prompt:rollback`、`prompt:test` |
| 知识库 | `knowledge:menu` | `knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:document:delete`、`knowledge:document:retry`、`knowledge:segment:manage`、`knowledge:retrieval:test` |
| 工具 | `tool:menu` | `tool:create`、`tool:update`、`tool:delete`、`tool:test`、`tool:enable` |
| 对话 | `conversation:menu` | `conversation:export`、`conversation:annotate` |
| 统计 | `analytics:menu` | `analytics:export`、`analytics:cost:view`、`analytics:evaluation:view` |
| 系统-用户 | `system:user:menu` | `system:user:create`、`system:user:update`、`system:user:delete`、`system:user:assign-role`、`system:user:reset-password` |
| 系统-角色 | `system:role:menu` | `system:role:create`、`system:role:update`、`system:role:delete`、`system:role:assign-permission` |
| 系统-权限 | `system:permission:menu` | `system:permission:create`、`system:permission:update`、`system:permission:delete` |
| 系统-API Key | `system:apikey:menu` | `system:apikey:create`、`system:apikey:update`、`system:apikey:delete` |
| 系统-审计 | `system:audit:menu` | `system:audit:view`、`system:audit:export` |
| 系统-告警 | `system:alert:menu` | `system:alert:create`、`system:alert:update`、`system:alert:delete` |
| 系统-配置 | `system:setting:menu` | `system:setting:update` |

**兼容权限**：旧码 `user:list/user:create/user:update/user:delete/role:list/role:assign/permission:list/agent:*/model:*/prompt:*/knowledge:*/tool:*` 保留，`visible=false`、`status=true`、`type=button`，`parent_id` 可为 NULL；不进入菜单树。

**默认角色**：admin（superuser）、operator、viewer 按 PRD 9.3 写入；若 PRD 14.1 尚未确认，按 9.3 建议值实现并在评审记录中标注。

### 2.4 bootstrap 三路径

| 场景 | 行为 |
|------|------|
| 无 `chenguang.db` | `init_data.py` 用当前模型 `create_all` + `alembic stamp head`；或 upgrade 后灌数据；必须实测可登录 |
| 有 `alembic_version` | `alembic upgrade head` |
| 无 `alembic_version` 但有数据 | 先 `alembic stamp d858feccac09`（V2 基线），再 `upgrade head`；禁止直接 stamp head |
| 迁移失败 | 本地备份后重建；生产中止并人工处理 |
| 重复执行 | 幂等 |

```mermaid
sequenceDiagram
  participant B as bootstrap_db.py
  participant DB as DB
  participant AL as Alembic
  participant ID as init_data.py
  B->>DB: 检查 chenguang.db 是否存在
  alt 不存在
    B->>ID: create_all + seed
    B->>AL: stamp head
  else 存在
    B->>DB: 检查 alembic_version
    alt 存在
      B->>AL: upgrade head
    else 缺失
      B->>AL: stamp d858feccac09
      B->>AL: upgrade head
    end
    alt 迁移失败
      B->>DB: 备份 chenguang.db.bak_timestamp
      B-->>B: 本地重建 / 生产中中止
    end
  end
```

### 2.4 SQLite/MySQL 兼容

- SQLite：`PRAGMA foreign_keys=ON`；`batch_alter_table`；`BigInteger().with_variant(Integer,"sqlite")`。
- MySQL：标准 ALTER；外键 RESTRICT/CASCADE。
- 迁移脚本不使用 `now()`；时间字段由 ORM/SQLAlchemy 处理。
- 现有基线迁移审计：若空库直接 `alembic upgrade head` 失败，则采用 `create_all + stamp head` 路径，并在测试中校验表结构一致。

---

## 3. 实施任务

### Task M1: 配置与 SQLite 连接

**Files:**
- Modify: `src/core/config.py`、`src/infra/database.py`、`.env.example`
- Test: `test/test_config.py`

- [ ] 编写测试：默认 `DATABASE_URL` 为 SQLite；环境变量可覆盖；SQLite 连接启用外键。
- [ ] 运行测试，确认失败。
- [ ] 增加 `DATABASE_URL`/`JWT_SECRET` 配置；连接事件执行 `PRAGMA`。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task M2: 结构迁移

**Files:**
- Create: `alembic/versions/<rev>_rbac_v2_schema.py`
- Test: `test/test_migrations.py`

**Depends:** Task M1（可配置 DATABASE_URL / SQLite PRAGMA）。

- [ ] 编写测试：空库 upgrade 后字段/索引/外键存在；SQLite 与 MySQL 均可执行。
- [ ] 运行测试，确认失败。
- [ ] 编写迁移（server_default、batch_alter_table）。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task M3: 数据迁移与种子

**Files:**
- Create/Modify: `alembic/versions/<rev>_rbac_v2_data.py`、`init_data.py`
- Test: `test/test_rbac_seed.py`

**Depends:** `permission-plan.md` Task P2（permissions 扩展字段的 ORM 已就绪）；Task M2 结构迁移已完成。

- [ ] 编写测试：旧码映射、内置角色重置、自定义角色保留、逐项断言 2.3 菜单/按钮种子存在且 type/parent_id/path/sort 正确、已有用户库权限树完整。
- [ ] 运行测试，确认失败。
- [ ] 实现数据迁移与种子；确保幂等。**拆分 `seed_auth` 的“users 非空直接 return”**：权限树 upsert 与默认角色绑定必须独立于用户是否存在。
- [ ] 补充 `viewer` 角色（现有 `ROLE_DEFS` 只有 admin/operator）；已有库由数据迁移写入。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

### Task M4: bootstrap 三路径

**Files:**
- Modify: `bootstrap_db.py`
- Test: `test/test_bootstrap_paths.py`

- [ ] 编写测试：无库、基线库、缺 alembic_version、重复执行。
- [ ] 运行测试，确认失败。
- [ ] 修复 bootstrap 逻辑（先 stamp 基线再 upgrade）。
- [ ] 运行测试，确认通过。
- [ ] 按用户指定消息提交。

---

## 4. 测试与验收

| 用例 | 断言 |
|------|------|
| 空库 | 建表/种子/登录成功 |
| 基线库 | upgrade 后新字段存在、权限映射完成 |
| 缺 alembic_version | stamp 基线 + upgrade，无 no such column |
| 重复执行 | 无重复关联、无报错 |
| SQLite 外键 | 删除被引用角色/权限被拒绝 |
| MySQL | 同一迁移成功 |
| 旧码映射 | operator 不出现系统管理；自定义角色映射正确 |

## 5. 风险

| 风险 | 应对 |
|------|------|
| 基线迁移 SQLite 不兼容 | 空库走 create_all + stamp；或修正基线迁移 |
| 数据迁移覆盖自定义权限 | 内置角色重置；自定义角色仅空绑定时写默认 |
| bootstrap 跳过迁移 | 三路径测试；缺版本先 stamp 基线 |
| 外键差异 | PRAGMA + 服务层引用检查双保险 |
