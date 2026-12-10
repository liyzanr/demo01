# 认证模块测试报告（Auth / Mock）

| 项目 | 内容 |
|------|------|
| 模块 | 登录、当前用户、用户菜单（Mock 实现） |
| 测试方式 | Vitest + jsdom，Mock 接口不依赖后端 |
| 测试文件 | `app/src/test/mock-auth.test.ts` |
| 执行结果 | **15 / 15 通过** |
| 对应计划 | `docs/design/plans/auth-plan.md`、`frontend-rbac-plan.md` F1/F4 |

## 1. 测试范围

- 演示账号 → 角色映射：`admin` / `operator` / `viewer` / 其他。
- `buildMockCurrentUser`：超管 `["*"]`、operator 无系统权限、viewer 只读。
- `getMockMenusFor`：按权限过滤菜单树。
- `mockAuthService.login/getMe/getMenus/logout`：token 与当前用户持久化、菜单一致性。
- 接口契约：登录返回 `access_token`、`token_type`、`expires_in=1800`。

## 2. 用例明细

| ID | 用例 | 预期 | 结果 |
|----|------|------|------|
| A-01 | `admin` 映射超管 | `{code:'admin', isSuperuser:true}` | 通过 |
| A-02 | `operator` 映射运营人员 | `isSuperuser:false` | 通过 |
| A-03 | `viewer` 映射只读访客 | `isSuperuser:false` | 通过 |
| A-04 | 未知用户名默认 operator | `code='operator'` | 通过 |
| A-05 | 超管权限 `["*"]` 且角色为 admin | 是 | 通过 |
| A-06 | operator 不含 `system:*` | 无 | 通过 |
| A-07 | viewer 只有 `:menu` 权限 | 是 | 通过 |
| A-08 | 超管菜单含系统管理 | 是 | 通过 |
| A-09 | operator 菜单为 6 项且无系统管理 | 是 | 通过 |
| A-10 | viewer 菜单无系统管理 | 是 | 通过 |
| A-11 | 登录写入 token 与用户 | token 以 `mock-token-` 开头、`expires_in=1800` | 通过 |
| A-12 | `getMe` 返回登录用户 | `username='viewer'`、只读权限 | 通过 |
| A-13 | `getMenus` 与 `getMe` 权限一致 | 无系统管理 | 通过 |
| A-14 | 缺少用户名或密码登录失败 | 抛出「请输入用户名和密码」 | 通过 |
| A-15 | `logout` 清除 token 与用户 | 全部为 null | 通过 |

## 3. 覆盖与结论

- 三种演示角色的登录、菜单与权限符合 PRD 第 3 节与 9.3：operator 看不到系统管理；viewer 拥有全部 8 个业务菜单（只读），无系统管理与写操作。
- `getMenus` 与 `getMe` 使用同一用户对象，避免菜单与权限码不一致。
- 登录响应包含 `expires_in`，前端可按 1800 秒处理会话提示。

## 4. 已知问题与说明

- Mock 登录不校验验证码与密码强度（与原实现保持一致），仅用于演示与前端联调。
- 用户 id 按用户名哈希生成，不同用户不再共享同一 id；老会话缺少角色信息时默认按 operator 兜底，绝不会自动提权为超管。
- 真实后端登录接口的验证码/错误码由后端测试覆盖，不在本 Mock 报告范围内。
