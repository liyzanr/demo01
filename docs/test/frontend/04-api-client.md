# API Client 模块测试报告（401 / 403 / 错误码）

| 项目 | 内容 |
|------|------|
| 模块 | `ApiClient` 响应处理、token 注入、401/403 语义 |
| 测试方式 | Vitest + jsdom，`fetch` 使用 `vi.stubGlobal` Mock |
| 测试文件 | `app/src/test/api-client.test.ts` |
| 执行结果 | **8 / 8 通过** |
| 对应计划 | `docs/design/plans/frontend-rbac-plan.md` F1、PRD 4.6 / 8.5 |

## 1. 测试范围

- 成功响应自动解包 `data`。
- `Authorization: Bearer <token>` 自动注入。
- 业务错误码（HTTP 200 + `code!=200`）抛出 `ApiError` 并保留 `code`。
- HTTP 403：抛出 `ApiError(status=403)`，不整页跳转。
- HTTP 401：清除 token 并抛出 `ApiError(status=401)`（测试环境不跳转）。
- GET 查询参数拼接，`undefined` 参数被忽略。

## 2. 用例明细

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| C-01 | 成功响应解包 `data` | 返回 `{id:1}` | 通过 |
| C-02 | 自动携带 Bearer token | `Authorization: Bearer abc-token` | 通过 |
| C-03 | 业务错误码 10003 | `ApiError.code=10003`、`message` 透传 | 通过 |
| C-04 | HTTP 403 | `ApiError.status=403`、`code=403`、提示「无权限执行该操作」 | 通过 |
| C-05 | HTTP 401 | 清除 `access_token`、`ApiError.status=401` | 通过 |
| C-06 | GET 参数拼接 | 包含 `include_disabled=true`，忽略 `undefined` | 通过 |
| C-07 | HTTP 200 + 业务码 401 | 清除 token，抛 `ApiError(401)` | 通过 |
| C-08 | HTTP 200 + 业务码 403 | 抛 `ApiError(403)` | 通过 |

## 3. 设计与行为说明

```text
401 → 清除 token →（非测试环境）跳转 /login → 抛 ApiError
403 → 不跳转 → 抛 ApiError(403)，由页面统一提示
业务码 ≠ 200/0 → 抛 ApiError(code)，页面展示 message
```

- 新增 `ApiError` 类，页面可据此区分「会话过期」「无权限」「业务校验失败」。
- 测试环境通过 `import.meta.env.MODE === 'test'` 关闭整页跳转，保证断言可执行。

## 4. 已知问题与建议

- 系统管理页（用户/角色/权限）已对加载与删除失败展示错误横幅；业务页仍以 `console.error` 为主，403 文案尚未统一展示，后续可接入全局 Toast。
