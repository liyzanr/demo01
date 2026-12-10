# 权限 UI 组件测试报告（Permission / PermissionGuard）

| 项目 | 内容 |
|------|------|
| 模块 | 按钮级权限组件、路由守卫 |
| 测试方式 | Vitest + jsdom + @testing-library/react |
| 测试文件 | `app/src/test/permission-ui.test.tsx` |
| 执行结果 | **9 / 9 通过** |
| 对应计划 | `docs/design/plans/frontend-rbac-plan.md` F2/F3、PRD 8.3 / 8.4 |

## 1. 测试范围

**`<Permission>` 按钮级控制**

- 有权限渲染子元素。
- 无权限默认不渲染。
- `mode="disable"` 保留元素但设置 `aria-disabled`、禁用指针事件。
- 数组权限按 any-of 放行。
- 通配符权限（`agent:*`）放行具体按钮。

**`<PermissionGuard>` 路由守卫**

- 有权限渲染页面。
- 无权限重定向 `/403`。
- 未登录且无用户信息时重定向 `/login`。
- 超管不受权限码限制。

## 2. 用例明细

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| U-01 | 有 `system:user:create` 渲染「新建用户」 | 可见 | 通过 |
| U-02 | 只有 `system:user:menu` 时不渲染「新建用户」 | 不可见 | 通过 |
| U-03 | `mode="disable"` | 元素存在，父节点 `aria-disabled=true` | 通过 |
| U-04 | 数组 any-of（`agent:create` / `agent:update`） | 有 `agent:update` 即可见 | 通过 |
| U-05 | `agent:*` 放行 `agent:delete` | 可见 | 通过 |
| U-06 | 守卫：有权限 | 渲染「用户页」 | 通过 |
| U-07 | 守卫：无权限 | 重定向「无权限页」，不渲染原页面 | 通过 |
| U-08 | 守卫：未登录 | 重定向「登录页」 | 通过 |
| U-09 | 守卫：超管 | 渲染「用户页」 | 通过 |

## 3. 覆盖与结论

- 按钮权限与路由守卫均调用 `PermissionContext` 的 `hasAnyPermission`，与后端通配符算法一致。
- 无权限时默认隐藏，符合 PRD 8.4「不渲染按钮，避免误导」。
- 守卫在 `loading` 期间展示占位，避免刷新时误跳 403。

## 4. 已知问题与说明

- 本报告覆盖核心组件；业务页面的按钮接入（Agent/Model/Prompt/Knowledge/Tool）为声明式使用，未逐个编写渲染测试，建议后续补充页面级快照测试。
- `Permission` 的 `disable` 模式仅做视觉与指针禁用，若被包裹组件支持 `disabled` 属性，建议同时透传。
