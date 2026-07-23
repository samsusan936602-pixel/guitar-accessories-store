# 项目决策记录

决策由 Site Controller 追加；已废止决策保留并通过 `supersedes` 关联。涉及产品、架构或外部权限的决策需要用户批准。

## DEC-001：采用双运行时模式

- 状态：已批准
- 日期：2026-07-15
- 决策人：Site Controller
- 决策：项目显式选择 `static_export` 或 `node_server`；任何 live 服务端能力强制 `node_server`。
- 原因：防止静态预览伪装真实 API，并让部署、健康检查和安全门禁可自动判定。
- 影响：manifest、功能矩阵、构建、测试和部署脚本必须校验该关系。
- 证据：`AGENTS.template.md` 与 `phases/06-deploying.md`。
- supersedes：无

## DEC-002：共享契约由 Site Controller 独占

- 状态：已批准
- 日期：2026-07-15
- 决策人：Site Controller
- 决策：package/lockfile、tsconfig、Prisma、migration、OpenAPI 和生成类型只由 Site Controller 修改。
- 原因：避免多角色并发覆盖和隐式契约漂移。
- 影响：其他角色只能提交 change request；合并前验证 contract version/commit/hash。
- 证据：`AGENTS.template.md` 与 `RULES.md`。
- supersedes：无
