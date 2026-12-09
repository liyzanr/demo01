# 前端权限框架（Frontend RBAC）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在前端建立统一的权限上下文、数据驱动菜单、路由守卫、按钮级权限组件与 403 处理，并把现有业务页面的操作按钮接入权限控制。

**Architecture:** 新增 `PermissionContext` 保存当前用户、权限码集合与菜单树；`AuthGuard` 负责登录态与权限加载；`PermissionGuard` 负责路由级校验；`<Permission>` 负责按钮显隐。菜单完全由后端 `/auth/me/menus` 下发，前端只维护路由组件映射与图标白名单。

**Tech Stack:** React 19、TypeScript strict、React Router v7、Vite、Tailwind CSS v4、shadcn/Radix。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（第 4.3/4.4、5.2、8 节）

## Global Constraints

- `hasPermission` 必须实现与后端一致的通配符匹配（`*`、`prefix:*`、精确）。
- 菜单树只来自后端；前端不硬编码菜单项与顺序。
- 无权限路由跳 `/403`；无权限按钮默认不渲染。
- 401 清除 token 跳登录；403 提示“无权限执行该操作”。
- 父级容器菜单只展开/收起；`/system` 重定向到第一个可见子菜单。
- 不引入新的状态管理库；使用 React Context。
- 计划不含实现代码。

## Review Focus

1. 刷新页面后权限上下文是否恢复，还是只判断 token 存在。
2. 通配符权限 `agent:*` 是否在菜单、路由、按钮三处一致生效。
3. 角色权限变更后，用户刷新能否拿到新菜单/按钮。
4. 直接访问未授权 URL 是否被拦截。
5. 父级菜单 path 为 `/system` 时是否误入兜底页。

---

## 1. 概要设计

### 1.1 模块职责

- 权限状态：加载 `/auth/me` 与 `/auth/me/menus`，提供 `hasPermission`。
- 菜单渲染：按后端树渲染侧边栏，图标白名单映射，父级展开状态。
- 路由守卫：按路由权限码拦截，未授权跳 403。
- 按钮控制：`<Permission>` 组件与 `usePermission` Hook。
- 异常处理：401/403 与 403 页面。
- 业务页接入：Agent/模型/Prompt/知识库/工具/对话/统计等页面按钮。

### 1.2 模块边界与依赖

| 依赖 | 说明 |
|------|------|
| `auth-plan.md` | `/auth/me`、`/auth/me/menus`、登录响应 |
| `permission-plan.md` | 权限码清单与匹配语义 |
| `role-plan.md` / `user-plan.md` | 系统管理页面按钮接入 |

### 1.3 文件结构

| 文件 | 责任 |
|------|------|
| `app/src/contexts/PermissionContext.tsx` | 用户/权限/菜单状态与 `hasPermission` |
| `app/src/utils/permission.ts` | 通配符匹配函数 |
| `app/src/components/AuthGuard.tsx` | 登录态 + 权限加载 |
| `app/src/components/PermissionGuard.tsx` | 路由权限守卫 |
| `app/src/components/Permission.tsx` | 按钮级权限组件 |
| `app/src/components/Forbidden.tsx` | 403 页面 |
| `app/src/layouts/DashboardLayout.tsx` | 后端菜单渲染、用户信息 |
| `app/src/App.tsx` | 路由权限配置、`/403`、`/system` 重定向 |
| `app/src/services/api/client.ts` | 401/403 处理 |
| `app/src/services/api/auth.ts` | `getMe`、`getMenus` |
| `app/src/pages/Login.tsx` | 登录后刷新权限上下文 |

---

## 2. 详细设计

### 2.1 用例清单

| 用例 | 参与者 | 目标 |
|------|--------|------|
| UC-F1 | 已登录用户 | 登录/刷新后加载用户、权限、菜单 |
| UC-F2 | 已登录用户 | 侧边栏按权限渲染 |
| UC-F3 | 已登录用户 | 访问路由前校验权限 |
| UC-F4 | 已登录用户 | 页面按钮按权限显隐 |
| UC-F5 | 已登录用户 | 无权访问/接口 403 的统一反馈 |
| UC-F6 | 管理员 | 角色权限变更后用户刷新生效 |

### 2.2 UC-F1 权限加载

**触发**：登录成功；页面刷新；token 变化。

**流程**：

1. `AuthGuard` 检查 `localStorage.access_token`。
2. 并行请求 `/auth/me` 与 `/auth/me/menus`。
3. 写入 `PermissionContext`：`user`、`permissions:Set`、`menus`、`isSuperuser`。
4. 任一请求 401 → 清 token → `/login`。
5. 加载完成前展示骨架/加载态，避免菜单闪烁。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant AG as AuthGuard
  participant PC as PermissionContext
  participant C as ApiClient
  participant API as FastAPI
  B->>AG: 打开受保护路由/刷新
  AG->>AG: 读取 access_token
  alt 无 token
    AG-->>B: 重定向 /login
  else 有 token
    AG->>PC: load()
    PC->>C: GET /auth/me
    C->>API: Bearer token
    API-->>C: CurrentUserRead
    PC->>C: GET /auth/me/menus
    C->>API: Bearer token
    API-->>C: MenuNode[]
    PC-->>AG: 状态就绪
    AG-->>B: 渲染页面
  end
```

### 2.3 UC-F2 菜单渲染

**规则**：

- 菜单树来自 `PermissionContext.menus`；不读取硬编码数组。
- 图标名通过白名单映射到 Lucide 组件；未知图标用默认。
- 父级容器（有 children）只展开/收起，不作为 Link。
- 当前路由命中子菜单时自动展开父级。
- 直接访问 `/system` 时重定向到第一个可见子菜单。
- 无可见子菜单的父级不渲染。
- 侧边栏底部用户信息读取 `user`。

```mermaid
sequenceDiagram
  participant PC as PermissionContext
  participant L as DashboardLayout
  participant R as React Router
  participant U as User
  PC-->>L: menus: MenuNode[]
  L->>L: 过滤/排序 + 图标映射
  R-->>L: 当前 location
  L->>L: 计算激活项与父级展开
  L-->>U: 渲染侧边栏
  alt 访问 /system
    R-->>L: /system
    L->>R: redirect 第一个可见子菜单
  end
```

### 2.4 UC-F3 路由守卫

**路由配置**：每个路由声明 `permission`；`PermissionGuard` 读取并校验。

**规则**：

- 列表/详情/版本页用菜单码；新建用 `:create`；编辑用 `:update`；专项操作页用对应动作码。
- 无权限 → `/403`。
- `/profile`、`/settings` 登录即可。
- 权限加载中不渲染页面，避免误跳。
- **路由-权限映射以 PRD 8.3 为唯一清单（约 39 条）**：实现时逐条登记到路由配置，Task F2 验收时核对条目数，不得只覆盖主路由。
- 面包屑基于当前路由与菜单树生成（PRD 8.2 第 6 条）。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant PG as PermissionGuard
  participant PC as PermissionContext
  participant R as Router
  B->>R: 导航到 /system/users
  R->>PG: 路由 + required permission
  PG->>PC: hasPermission("system:user:menu")
  alt 有权限
    PG-->>R: 渲染页面
  else 无权限
    PG-->>R: Navigate /403
  end
```

### 2.5 UC-F4 按钮级控制

**用法**：

- 组件：`<Permission code="system:user:create">`，无权限不渲染；`mode="disable"` 可禁用展示。
- Hook：`usePermission().hasPermission(code)`。
- 表格行内操作、批量操作、弹窗提交按钮全部接入。
- 按钮权限码与后端接口一致；前端隐藏不是安全边界。

```mermaid
sequenceDiagram
  participant P as 页面
  participant PB as Permission
  participant PC as PermissionContext
  P->>PB: code="system:user:delete"
  PB->>PC: hasPermission(code)
  alt true
    PB-->>P: 渲染子组件
  else false
    PB-->>P: 不渲染 / disabled
  end
```

### 2.6 UC-F5 403 处理

- `/403` 页面：说明 + 返回首页。
- `ApiClient`：HTTP 403 抛出带 `code=403` 的错误；页面统一提示，不强制跳转。
- 路由守卫拦截直接跳 403。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant C as ApiClient
  participant API as FastAPI
  participant T as Toast/页面
  B->>C: 调用接口
  C->>API: HTTP
  API-->>C: HTTP 403 {code:403}
  C-->>T: 抛出 403 错误
  T-->>B: 提示“无权限执行该操作”
```

### 2.7 UC-F6 权限刷新

- 每次进入应用（刷新/重新登录）重新拉取 `/auth/me` 与菜单。
- 管理员修改角色权限后，受影响用户刷新页面生效。
- 本期不做 WebSocket/轮询推送。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant AG as AuthGuard
  participant PC as PermissionContext
  participant API as FastAPI
  B->>AG: 刷新页面 / 重新登录
  AG->>PC: refresh()
  PC->>API: GET /auth/me
  API-->>PC: 最新用户/权限
  PC->>API: GET /auth/me/menus
  API-->>PC: 最新菜单树
  PC->>PC: 重算菜单/按钮状态
  PC-->>B: 渲染最新权限
```

---

## 3. 接口与类型契约

| 类型 | 字段 |
|------|------|
| `CurrentUser` | `id`、`username`、`email`、`is_superuser`、`roles`、`permissions` |
| `MenuNode` | `id`、`code`、`name`、`path`、`icon`、`sort`、`children` |
| `PermissionContextValue` | `user`、`permissions`、`menus`、`isSuperuser`、`loading`、`refresh`、`hasPermission` |

**匹配函数**：`permissionMatches(owned: string, required: string): boolean`，与后端 `permission_matches` 使用同一组样例测试。

---

## 4. 业务页面按钮接入清单

| 页面 | 按钮/操作 | 权限码 |
|------|-----------|--------|
| Agent 列表 | 新建 | `agent:create` |
| Agent 详情 | 编辑/删除/启动/停止/发布/回滚 | 对应 `agent:*` 动作码 |
| 模型列表 | 新建/编辑/删除 | `model:create/update/delete` |
| 模型供应商 | 管理/测试 | `model:provider:manage`、`model:test` |
| Prompt | 新建/编辑/删除/发布/回滚 | `prompt:*` |
| 知识库 | 新建/编辑/删除/上传/删除文档/重试/分段/检索测试 | `knowledge:*` |
| 工具 | 新建/编辑/删除/启停/测试 | `tool:*` |
| 对话 | 导出/标注 | `conversation:export/annotate` |
| 统计 | 导出/费用/评估 | `analytics:*` |
| 系统管理 | 各页新建/编辑/删除/分配 | `system:*` |

---

## 5. 实施任务

### Task F1: 权限上下文与匹配工具

**Files:**
- Create: `app/src/contexts/PermissionContext.tsx`、`app/src/utils/permission.ts`
- Modify: `app/src/services/api/auth.ts`、`app/src/services/api/client.ts`
- Test: 与后端共用样例的单元测试（如引入 Vitest）或手工对照表

- [ ] 定义 `CurrentUser`、`MenuNode`、`PermissionContextValue` 类型。
- [ ] 实现 `permissionMatches`，覆盖 `*`、`agent:*`、精确匹配。
- [ ] 实现 Context 加载/刷新/401 处理。
- [ ] 运行 `npm.cmd run build`，确认通过。
- [ ] 按用户指定消息提交。

### Task F2: 菜单与路由守卫

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`、`app/src/App.tsx`、`app/src/components/AuthGuard.tsx`
- Create: `app/src/components/PermissionGuard.tsx`、`app/src/components/Forbidden.tsx`

- [ ] 菜单改为后端数据驱动 + 图标白名单 + 父级展开。
- [ ] 按 PRD 8.3 逐条配置路由权限码，核对映射条目数；未授权跳 403。
- [ ] 面包屑改为基于当前路由与菜单树生成。
- [ ] `/system` 重定向、用户信息读取 Context。
- [ ] 运行构建，手工验证三种账号。
- [ ] 按用户指定消息提交。

### Task F3: 按钮权限组件与业务页接入

**Files:**
- Create: `app/src/components/Permission.tsx`
- Modify: 各业务页面与系统管理页面

- [ ] 实现 `<Permission>` 与 `usePermission`。
- [ ] 按第 4 节清单逐页接入按钮。
- [ ] 运行构建，手工验证 viewer 看不到写操作、operator 看不到系统管理。
- [ ] 按用户指定消息提交。

### Task F4: 登录与 Mock 同步

**Files:**
- Modify: `app/src/pages/Login.tsx`、`app/src/services/mock/auth.ts`

- [ ] 登录成功后触发 Context 刷新。
- [ ] Mock 模式返回超管权限/菜单演示数据。
- [ ] 运行构建，手工验证 Mock/真实两种模式。
- [ ] 按用户指定消息提交。

---

## 6. 测试与验收

| 用例 | 断言 |
|------|------|
| 刷新恢复 | 有 token 时拉取用户/权限/菜单，失败跳登录 |
| 菜单过滤 | operator 看不到系统管理 |
| 路由守卫 | 直接访问无权 URL → 403 |
| 按钮控制 | viewer 看不到新建/编辑/删除 |
| 通配符 | `agent:*` 在菜单/路由/按钮一致 |
| 403 | 接口 403 提示正确 |
| `/system` | 重定向第一个可见子菜单 |

## 7. 风险

| 风险 | 应对 |
|------|------|
| 权限上下文与后端口径不一致 | 共用样例测试；匹配函数唯一实现 |
| 菜单闪烁/重复请求 | AuthGuard 统一加载，路由等待 loading |
| 页面按钮遗漏 | 按第 4 节清单逐页走查 |
| 前端测试未配置 | 本期以构建 + 手工验收为主，后续引入 Vitest |
