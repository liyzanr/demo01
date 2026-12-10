# RBAC 前端 Mock 测试报告总览

| 项目 | 内容 |
|------|------|
| 版本 | V1.0（2026-12-10） |
| 范围 | 辰光 Agent 平台前端 RBAC 模块（权限上下文、菜单、路由守卫、按钮权限、403、API Client、系统管理接口） |
| 技术栈 | React 19 + TypeScript + Vite + React Router v7（未更换） |
| 测试框架 | Vitest 3 + jsdom + @testing-library/react |
| 执行命令 | `cd app && npm test` |
| 结果 | **7 个测试文件，73 个用例，73 通过，0 失败**；浏览器烟囱测试 3 组通过 |

## 1. 报告索引

| 报告 | 覆盖模块 | 用例数 | 结果 |
|------|----------|--------|------|
| [01-permission-core.md](01-permission-core.md) | 权限匹配、权限目录、PermissionContext | 31 | 全部通过 |
| [02-auth-module.md](02-auth-module.md) | 登录、当前用户、用户菜单（Mock） | 15 | 全部通过 |
| [03-system-module.md](03-system-module.md) | 权限树、用户更新、重置密码、角色/权限分配契约 | 11 | 全部通过 |
| [04-api-client.md](04-api-client.md) | 401 / 403 / 业务错误码 / token 注入 | 8 | 全部通过 |
| [05-permission-ui.md](05-permission-ui.md) | `<Permission>`、`<PermissionGuard>`、403 跳转 | 9 | 全部通过 |

## 2. 执行结果

```text
 ✓ src/test/api-client.test.ts            (8 tests)
 ✓ src/test/system-service.test.ts        (11 tests)
 ✓ src/test/permission-context.test.tsx   (5 tests)
 ✓ src/test/permission-ui.test.tsx        (9 tests)
 ✓ src/test/mock-auth.test.ts             (15 tests)
 ✓ src/test/permission-catalog.test.ts    (13 tests)
 ✓ src/test/permission-utils.test.ts      (12 tests)

 Test Files  7 passed (7)
      Tests  73 passed (73)
   Duration  ~11s
```

## 3. 浏览器烟囱测试（Mock 模式）

启动方式：`cd app && VITE_USE_MOCK=true npm run dev`（覆盖 `.env.local` 的 `VITE_USE_MOCK=false`）。

| 场景 | 操作 | 预期 | 实际 |
|------|------|------|------|
| operator 菜单过滤 | 登录 `operator` / `123456` | 侧边栏无「系统管理」，有「Agent管理」 | 通过 |
| operator 路由拦截 | 地址栏访问 `/system/users` | 跳转 `/403` 并显示「无访问权限」 | 通过 |
| admin 全量菜单 | 登录 `admin` | 侧边栏有「系统管理」，可进入用户管理 | 通过 |
| viewer 按钮控制 | 登录 `viewer` 访问 `/agents` | 无「新建Agent」、无删除按钮 | 通过 |
| operator 按钮控制 | 登录 `operator` 访问 `/agents` | 有「新建Agent」 | 通过 |
| 页面运行错误 | 全流程 | 无 console/page error | 通过 |
| 多级面包屑 | admin 访问 `/system/users` | 显示「首页 / 系统管理 / 用户管理」 | 通过 |
| 权限树操作 | admin 访问 `/system/permissions` | 树节点含「停用/编辑/删除」入口 | 通过 |
| viewer 全部业务菜单 | viewer 登录 | 含模型管理、工具管理，无系统管理 | 通过 |

## 4. 与计划的功能覆盖（目标 80–90%）

| 计划项 | 状态 | 说明 |
|--------|------|------|
| PermissionContext + `hasPermission` | 完成 | 含 `*`、`prefix:*`、any-of |
| 通配符匹配工具 `utils/permission.ts` | 完成 | 与后端算法一致，单测覆盖 |
| 菜单数据化（后端菜单树） | 完成 | `DashboardLayout` 渲染 `menus`，图标白名单，父级容器非链接 |
| 面包屑基于菜单树 | 完成 | 支持多级菜单 |
| 路由守卫 + `/403` | 完成 | 全量路由声明权限码，`/system` 重定向 |
| `<Permission>` 按钮组件 | 完成 | hide / disable 两种模式 |
| API Client 401/403 | 完成 | `ApiError` 携带 status/code |
| `/auth/me`、`/auth/me/menus` | 完成 | API + Mock 双实现 |
| Mock 角色演示（admin/operator/viewer） | 完成 | 登录名即角色，菜单与按钮随角色变化 |
| 用户管理页按钮权限 | 完成 | 新建/分配角色/删除；非超管不能分配 admin 角色 |
| 角色管理页按钮权限 | 完成 | 新建/编辑/删除/分配权限；admin 角色仅超管可分配权限 |
| 权限管理页权限树 | 完成 | 树形/列表切换、`include_disabled`、节点启停用/编辑/删除 |
| 业务页按钮接入 | 部分完成 | Agent（新建/启停/编辑/删除）、Model（供应商/新建/测试/编辑/删除）、Prompt/Knowledge/Tool 新建已接入；其余行内操作与导出按钮待接入 |
| 角色权限树勾选 | 完成 | 改用 `/permissions/tree`，树形多选、父子联动、自动补齐祖先 |
| 页面级渲染测试 | 部分完成 | 核心组件有测试；业务页依赖浏览器烟囱测试 |

按核心计划项估算：**约 88%**（上表 13/15 项完成，主要缺口为业务页次要按钮与页面级 403 提示）。

## 5. 新增/修改文件

**新增**

- `app/src/types/permission.ts`
- `app/src/utils/permission.ts`
- `app/src/contexts/PermissionContext.tsx`
- `app/src/components/Permission.tsx`
- `app/src/components/PermissionGuard.tsx`
- `app/src/pages/Forbidden.tsx`
- `app/src/services/mock/data/permission.ts`
- `app/src/test/*.test.{ts,tsx}`、`app/src/test/setup.ts`

**修改**

- `App.tsx`（路由权限、403、`/system` 重定向）
- `AuthGuard.tsx`（Provider + 加载态断言）
- `layouts/DashboardLayout.tsx`（菜单数据化、面包屑、用户信息）
- `services/api/client.ts`（ApiError、401/403）
- `services/api/auth.ts`、`services/mock/auth.ts`、`services/auth.ts`
- `services/api/system.ts`、`services/mock/system.ts`、`services/system.ts`
- `pages/system/{Users,Roles,Permissions}.tsx`
- `pages/{agent,model,prompt,knowledge,tool}/List.tsx`
- `vite.config.ts`、`package.json`（Vitest 配置与脚本）

## 6. 已知问题

1. **真实后端 RBAC 接口尚未实现**：前端已调用 `/auth/me`、`/auth/me/menus`、`/permissions/tree`、`PUT /users/{id}`、`PUT /users/{id}/password`，但当前仓库后端无对应路由。**Mock 模式可完整演示；真实模式需后端按 PRD 落地后才能端到端联调。**
2. **`npm run build` 仍有 57 个 TypeScript 错误，均来自既有 Mock/类型不一致文件**（conversation、analytics、audit 等），本次 RBAC 新增与修改文件不在错误列表中；RBAC 相关文件 ESLint 已通过。
3. 业务页其余行内操作（Prompt/Knowledge/Tool 编辑删除、对话/统计导出）尚未全部接入 `<Permission>`；系统管理页已增加错误横幅，业务页仍以 console 记录为主。
4. 权限创建/编辑表单仍只有 code/name/description 三个字段，未包含 type/parent_id/path/icon/sort/visible/status。
5. Mock 模式登录不校验密码强度，仅用于演示与联调。

## 7. 复现方式

```bash
cd app
npm install
npm test                       # 70 个用例
VITE_USE_MOCK=true npm run dev # Mock 模式联调
```

演示账号：`admin`（超管）、`operator`（运营）、`viewer`（只读），密码任意（Mock）。
