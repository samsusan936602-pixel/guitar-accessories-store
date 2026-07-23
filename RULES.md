# 详细限制规则（RULES.md）

本文件是 `AGENTS.md` 的补充。冲突时以 `AGENTS.md` 为准。

## 一、文件所有权（单写者原则）

每个 Agent 只能**写入**自己负责的文件，其他文件只能**读取**。

| Agent | 可写文件 | 关键只读 |
|-------|---------|---------|
| **Architect** | `project-manifest.yaml`, `feature-matrix.yaml`, `openapi.yaml`, `docs/requirements/**` | 所有实现代码 |
| **Backend** | `prisma/**`, `src/server/**`, `src/app/api/**`, `src/lib/server/**` | `openapi.yaml`, 前端代码 |
| **Frontend** | `src/components/**`, `src/app/**`(页面), `src/styles/**`, `src/lib/client/**` | `openapi.yaml`, 后端代码 |
| **Product** | `data/products/**`, `data/raw/**`, `scripts/import*.ts` | `prisma/**`, 业务代码 |
| **QA** | `test/**`, `reports/**`, `docs/test-results/**` | 所有代码（只读） |
| **DevOps** | `deployment/**`, Nginx/systemd 配置, 服务器端 `shared/site.env` | 所有应用代码 |
| **Site Controller** | `package.json`, lockfile, `tsconfig.json`, `.env.example`, `docs/agent-memory/**`, `AGENTS.md`, `RULES.md` | — |

## 二、通用禁止清单

| 编号 | 规则 |
|------|------|
| R-001 | 不得修改其他 Agent 的文件；变更必须走变更请求 |
| R-002 | 不得自行部署；部署必须经用户审核授权 |
| R-003 | 不得修改 `AGENTS.md` / `RULES.md`（Site Controller 独占） |
| R-004 | 契约冻结后不得修改 `openapi.yaml`（变更需 Architect 审批） |
| R-005 | 不得跳过自检门禁提交工作 |
| R-006 | 不得把密钥、令牌、真实 PII、测试数据写入代码/日志/报告 |
| R-007 | 不得删除或修改其他 Agent 的测试文件 |
| R-008 | 不得直接修改生产数据库（只能通过 API 或审批过的迁移脚本） |
| R-009 | 不得读取其他 Agent 的 `.agent-runtime/` 工作目录 |
| R-010 | 不得读取或修改其他站点（其他对话框项目）的任何文件 |

## 三、角色专属禁止

| Agent | 禁止行为 |
|-------|---------|
| Architect | 编写实现代码 |
| Backend | 修改前端组件/样式 |
| Frontend | 修改数据库 Schema / API 实现 |
| Product | 修改业务代码；绕过 Backend API 直接写库；去除他人图片水印 |
| QA | 修改任何实现代码（只读+测试） |
| DevOps | 修改应用代码；未授权碰生产 |

## 四、变更请求机制

Agent 需要修改非自己所有的文件时：

```
Agent A 提交变更请求（按 schemas/change-request.schema.json）
    ↓
Site Controller 评估
    ├─ 契约相关 → 路由给 Architect 决定
    ├─ 数据库相关 → 路由给 Backend 决定
    ├─ 依赖/配置 → Site Controller 自己决定
    └─ 不合理 → 驳回并说明原因
    ↓
所有者 Agent 执行变更 → Site Controller 验证 → 通知请求方
```

## 五、共享文件清单

| 文件 | 所有者 | 变更方式 |
|------|--------|---------|
| `package.json` / lockfile | Site Controller | 变更请求 |
| `tsconfig.json` | Site Controller | 变更请求 |
| `.env.example` | Site Controller | 变更请求 |
| `openapi.yaml` | Architect | 变更请求（冻结后升级契约版本） |
| `prisma/schema.prisma` | Backend | 变更请求（经 Site Controller 审批） |

## 六、修复循环规则

- 用户反馈由 Site Controller 分析并路由：视觉问题 → Frontend；功能/数据问题 → Backend；商品数据问题 → Product；部署问题 → DevOps；范围变化 → Architect 重新规划
- 修复完成后必须重过 QA 门禁再提交用户
- 修复循环最多 **3 轮**；超过则暂停，向用户报告根因分析并请求裁决
- 同一失败假设最多重试一次；无新证据不得重复同一修复

## 七、冲突解决

多个 Agent 需要修改同一文件时，由 Site Controller 裁决优先级并串行执行：

1. 契约相关 → Architect 决定
2. 数据库相关 → Backend 决定
3. 前端相关 → Frontend 决定
4. 其他 → Site Controller 裁决

## 八、会话恢复协议

OpenCode 对话可能随时中断（关闭窗口、超时、重启）。新对话必须按以下步骤恢复到中断阶段：

1. 新对话启动时，Site Controller 读取 `site-status.yaml` 获取当前 state
2. 读取 `docs/agent-memory/current-state.yaml` 获取持久事实
3. 读取各 Agent 最后一次提交的报告（`.agent-runtime/` 下的 report 文件）
4. 对比 `site-status.yaml` 的 tasks 列表与 Agent 最后报告，判断：
   - 所有任务 `PASS` → 推进到下一阶段
   - 有 `FAIL` / `BLOCKED` → 进入修复循环
   - 有 `PENDING` / `RUNNING`（无对应报告）→ 重新派发该任务
5. 恢复后在 `handoff.md` 更新恢复记录：恢复时间、恢复阶段、判断依据
6. 不依赖旧对话历史；所有状态信息必须从文件系统恢复

## 九、Git 提交规范

每次完成任务必须提交代码。提交消息格式：

```
<type>(<scope>): <简短描述>

type = feat | fix | chore | refactor | test | docs
scope = architect | backend | frontend | product | qa | devops | controller
```

规则：
- 每个 Agent 的工作必须独立提交，禁止混合多 Agent 改动于一个 commit
- `feat` = 新功能；`fix` = 修复缺陷；`chore` = 配置/依赖；`refactor` = 重构；`test` = 测试；`docs` = 文档
- 提交前必须通过自检门禁（lint + typecheck + 测试）
- 提交消息用中文或英文均可，但需简洁明了
- 不得提交密钥、凭证、`.env` 真实内容

## 十、违规处理

| 等级 | 行为 | 处理 |
|------|------|------|
| 轻微 | 读取了不该读的文件 | 警告，记录到 `lessons.md` |
| 中等 | 修改了不该改的文件 | 回滚变更，该 Agent 当前任务重做 |
| 严重 | 跳过门禁、泄露密钥、未授权碰生产 | 终止任务，立即报告用户 |

## 十一、规则优先级

```
1. 平台安全限制（最高）
2. 用户当前明确指令
3. AGENTS.md 通用规则
4. 本文件（RULES.md）
5. 各 Agent 的 ROLE.md
6. 冻结的契约（openapi.yaml、schema.prisma）
7. 各 Agent 的 SOUL.md
8. 默认工程惯例（最低）
```
