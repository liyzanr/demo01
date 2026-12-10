# 权限核心模块测试报告（Permission Core）

| 项目 | 内容 |
|------|------|
| 模块 | 权限匹配算法、权限目录、权限上下文 |
| 测试方式 | Vitest + jsdom（Mock 数据，不依赖后端） |
| 测试文件 | `app/src/test/permission-utils.test.ts`、`permission-catalog.test.ts`、`permission-context.test.tsx` |
| 执行命令 | `cd app && npm test` |
| 执行结果 | **31 / 31 通过**（本模块） |
| 对应计划 | `docs/design/plans/permission-plan.md` P1、`frontend-rbac-plan.md` F1 |

## 1. 测试范围

- `permissionMatches`：`*`、`prefix:*`、精确匹配、空值。
- `hasPermissionIn` / `hasAnyPermissionIn`：单权限与 any-of 语义。
- `filterMenuTree`：按权限过滤菜单树、父级容器规则、通配符授权。
- 权限目录：16 个菜单、59 个按钮、兼容权限、父子关系、排序。
- `PermissionContext`：加载用户/菜单、超管、通配符、未登录、加载失败。

## 2. 用例明细

### 2.1 通配符匹配与工具（12 例）

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| P-01 | `*` 匹配 `system:user:create` | true | 通过 |
| P-02 | `*` 匹配 `agent:menu` | true | 通过 |
| P-03 | `agent:*` 匹配 `agent`（前缀本身） | true | 通过 |
| P-04 | `agent:*` 匹配 `agent:menu` | true | 通过 |
| P-05 | `agent:*` 匹配 `agent:create` | true | 通过 |
| P-06 | `agent:*` 匹配 `agent:monitor:view`（多级动作） | true | 通过 |
| P-07 | `agent:*` 不匹配 `model:create` | false | 通过 |
| P-08 | `system:user:*` 不匹配 `system:role:menu` | false | 通过 |
| P-09 | 精确码只匹配自身 | true / false | 通过 |
| P-10 | 空 owned 或空 required | false | 通过 |
| P-11 | any-of：`['model:create','model:menu']` 命中一项 | true | 通过 |
| P-11a | 仅授权容器 `system:menu` 时不显示空分组 | `[]` | 通过 |

### 2.2 菜单过滤（4 例）

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| P-12 | 只保留已授权菜单 | `['dashboard:menu','agent:menu']` | 通过 |
| P-13 | 父级容器只要有可见子菜单就保留 | `system:menu` 保留且子项为 `system:role:menu` | 通过 |
| P-14 | 通配符授权整组菜单 | `['agent:menu','system:menu']` | 通过 |
| P-15 | 无授权返回空树 | `[]` | 通过 |

### 2.3 权限目录（13 例）

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| P-16 | 菜单权限数量 | 16 | 通过 |
| P-17 | 按钮权限数量 | 59 | 通过 |
| P-18 | 每个按钮都有合法父级菜单 | 全部命中 | 通过 |
| P-19 | 兼容权限 `legacy=true`、`visible=false`、`status=true` | 全部满足 | 通过 |
| P-20 | 权限码全局唯一 | 无重复 | 通过 |
| P-21 | 默认树只含 `status=true`，兼容权限仍在分配树 | 含 `user:list` | 通过 |
| P-22 | `includeDisabled=true` 含停用/兼容节点 | 含 `user:list` | 通过 |
| P-23 | 按钮 `parent_id` 指向所属菜单 | `agent:create → agent:menu.id` | 通过 |
| P-24 | 系统管理下 7 个子菜单 | 7 | 通过 |
| P-25 | 同级节点按 `sort` 升序 | 有序 | 通过 |
| P-26 | 顶层菜单顺序（系统管理为容器） | 9 项 | 通过 |
| P-27 | `admin` 为 `['*']` | 是 | 通过 |
| P-28 | `viewer` 只有菜单权限 | 是 | 通过 |

### 2.4 权限上下文（5 例）

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| P-29 | 加载用户与菜单 | 用户、菜单写入 Context | 通过 |
| P-30 | 超管 `hasPermission` 恒为 true | true | 通过 |
| P-31 | 通配符权限前端放行 | true | 通过 |
| P-32 | 未登录不请求接口 | `getMe` 未调用 | 通过 |
| P-33 | 接口失败进入错误状态 | `error` 有值、`user=null` | 通过 |

## 3. 覆盖与结论

- 匹配算法与 PRD 5.2 的参考实现（后端计划中的 `permission_matches`）使用同一组边界样例；后端实现尚未落地，当前验证的是前端实现与 PRD 语义一致。
- 菜单过滤覆盖父级容器、通配符、空权限三种关键分支。
- 权限目录与 PRD 9.1/9.2 数量一致（16 菜单 / 59 按钮 / 12 兼容权限）。

## 4. 已知问题

- 无功能性缺陷。
- 说明：`includeDisabled=false` 仍会返回兼容权限（其 `status=true`），符合 PRD 6.3「分配树保留 legacy 分组」的设计。
