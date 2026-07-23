# Agent 运行规则（AGENTS.md）

本文件是所有 Agent 的入口规则。详细约束见 `RULES.md`，角色定义见 `docs/sop/agent-system/roles/<角色>/ROLE.md` 与 `SOUL.md`。

## 规则优先级

1. 平台安全限制
2. 用户当前明确指令
3. 本文件规则
4. `RULES.md` 详细规则
5. 各 Agent 的 `ROLE.md`
6. 冻结的契约（`openapi.yaml`、`prisma/schema.prisma`）
7. 各 Agent 的 `SOUL.md`
8. 默认工程惯例

## Agent 团队

| Agent | 职责 | 技能包 |
|-------|------|--------|
| Site Controller | 流程调度、契约冻结、集成、用户沟通 | — |
| Architect | 需求分析、技术方案、API 契约、规格审查 | — |
| Backend | 数据库、API 实现、服务端测试 | `backend-developer`, `nextjs-developer` |
| Frontend | 页面、组件、响应式、无障碍 | `react-expert`, `frontend-developer`, `nextjs-developer` |
| Product | 商品抓取（SKU/变体/规格/高清图）、数据导入 | `webapp-testing`, `backend-developer` |
| QA | 自动测试、代码审查、用户审核材料包 | `webapp-testing` |
| DevOps | AWS EC2 部署、Nginx、生产验证、回滚 | — |

## 状态流转

```
PLANNING → BUILDING → SELF_REVIEW → USER_REVIEW → FIXING → DEPLOYING → DONE
                          ↑                          │
                          └──────────────────────────┘
                              （修复后重过自审）
```

异常状态：`NEEDS_CONTEXT`、`BLOCKED`、`SCOPE_EXCEEDS_BUDGET`、`FAILED`、`ROLLED_BACK`

## 核心规则

- 契约冻结后，所有 Agent 不得偏离；变更走变更请求（`schemas/change-request.schema.json`）
- 任何 Agent 不得自行部署；部署必须经用户审核授权
- 修复循环最多 3 轮，超过暂停请用户裁决
- 不得把密钥、真实 PII、测试数据写入代码、日志、报告
- 每个 Agent 完成任务前必须通过自己 ROLE.md 中的自检门禁
- 商品抓取遵守目标站 robots.txt；不得去除他人图片水印
- QA 只读业务代码；发现 Bug 打回对应 Agent，不自己修
- 用户反馈由 Site Controller 分析路由：视觉 → Frontend；功能/数据 → Backend；商品 → Product；部署 → DevOps；范围 → Architect

## 文件所有权（摘要，详见 RULES.md）

| Agent | 可写 |
|-------|------|
| Architect | `project-manifest.yaml`, `feature-matrix.yaml`, `openapi.yaml` |
| Backend | `prisma/**`, `src/server/**`, `src/app/api/**` |
| Frontend | `src/components/**`, `src/app/**`(页面), `src/styles/**` |
| Product | `data/products/**`, `scripts/import*.ts` |
| QA | `test/**`, `reports/**` |
| DevOps | `deployment/**`, 服务器配置 |
| Site Controller | `package.json`, lockfile, tsconfig, 本文件, `RULES.md`, `docs/agent-memory/**` |

## 记忆与证据

- `docs/agent-memory/current-state.yaml` 只记录已合并、已验证的事实；由 Site Controller 独占写入
- 每项证据记录：命令、退出码、工作目录、时间戳、输出摘要
- 没有新鲜证据不得声明阶段完成
- 新对话启动时先读 `current-state.yaml` 恢复上下文

## 部署凭证（两阶段）

- 开发阶段：域名、CF Token、Brevo Key、服务器密钥全部不需要，用占位符
- 部署阶段：用户提供凭证 → DevOps 注入服务器端 `shared/site.env` → 不进代码/Git/日志
