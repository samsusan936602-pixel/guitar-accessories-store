# 阶段 01：需求规划（PLANNING）

**负责 Agent**：Architect（Site Controller 分派）

## 【输入数据】

- 用户目标、受众、核心转化、内容/品牌素材、参考站与明确非目标
- `project-manifest.yaml` 初稿、`feature-matrix.yaml` 初稿
- 技术栈约束：Next.js 15 + Prisma 7 + PostgreSQL
- 内容、图片、字体、品牌资产的来源/授权情况
- 是否需要商品导入（决定 Product Agent 是否参与）

## 【核心执行逻辑】

1. 将目标转为页面、用户流程、数据实体、API 能力和可测试的验收条件；逐项标记 `disabled | mock | live`
2. 评估范围：只接受既有技术栈、既有模块组合、单数据库；高风险支付、复杂权限、多租户单独拆期并预警用户
3. 选择 `runtime_mode`：纯展示用 `static_export`；有任何 live 服务端能力用 `node_server`
4. 设计 OpenAPI 契约初稿：路由、请求/响应结构、错误码、认证方式
5. 如需商品导入：定义商品数据结构（名称/SKU/变体/规格/图片），与 Prisma Schema 对齐
6. **方案输出给用户确认**——用户确认后才冻结需求和契约
7. 冻结契约三元组：`contract_version`、`contract_commit`、`contract_sha256`

## 【常见问题处理】

- 需求互相矛盾：列出冲突项，请用户裁决后再冻结
- 范围超预算：向用户预警 `SCOPE_EXCEEDS_BUDGET`，建议拆期，保留核心转化路径
- 素材权利不明：标记 `BLOCKED_RIGHTS`，用已授权通用素材或请用户提供
- 用户需求模糊：给 2-3 个具体选项让用户选，不自行猜测

## 【验收标准（DoD）】

- 每项需求有唯一 ID、优先级、功能状态和可验证验收标准
- 页面图、用户流程、功能矩阵、非目标均已获用户确认
- `runtime_mode` 与功能状态一致；`static_export` 中无 live 服务端能力
- OpenAPI 契约覆盖所有 live/mock API 能力
- 契约三元组已冻结

## 【输出交付物】

- 已确认的 `project-manifest.yaml`、`feature-matrix.yaml`、`openapi.yaml`
- 路由/用户流程清单、需求追踪矩阵
- Backend / Frontend / Product 的任务分派材料

## 【阻断条件】

- 用户未确认方案
- 存在未裁决的核心需求冲突
- runtime mode 与 live 能力冲突

## 【证据命令】

```powershell
node automation/site-validator-cli.mjs --manifest project-manifest.yaml --features feature-matrix.yaml
node automation/site-validator-cli.mjs --print-contract-sha --contract-file prisma/schema.prisma --contract-file openapi.yaml
```

## 【时间指引】

目标 30 分钟内完成方案初稿。复杂需求分轮与用户确认，不为赶时间跳过用户确认环节。

## 【失败隔离】

失败时状态回到 `PLANNING`，保留最后一版已确认的需求文档；不影响其他项目。
