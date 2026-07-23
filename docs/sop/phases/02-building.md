# 阶段 02：并行构建（BUILDING）

**负责 Agent**：Backend + Frontend 并行（Site Controller 分派与集成）

## 【输入数据】

- 冻结的 `openapi.yaml`、contract 三元组
- 已确认的 `project-manifest.yaml`、`feature-matrix.yaml`
- 路由/用户流程规划、数据实体与关系需求
- 授权素材、错误/空/加载状态清单

## 【核心执行逻辑】

### Backend（并行线 1）

1. 设计并实现 Prisma Schema：规范化、主外键、索引、约束、软删除边界；金额最小单位整数、时间 UTC
2. 按 Route Handler → Service → Repository 分层实现
3. 统一实现：输入校验、认证授权、错误映射（4xx 不返 500）、requestId、日志脱敏
4. 写入接口落实幂等、事务、并发控制
5. 公共 DTO 白名单映射，禁止直接序列化数据库实体
6. 如有商品导入需求：提供批量导入 API
7. 自检：`tsc --noEmit` + API 测试 + 契约测试

### Frontend（并行线 2）

1. 默认 Server Component；仅交互必需时用 Client Component
2. 基于冻结契约生成/使用 API client；API 未就绪时用 Mock provider
3. 每个流程覆盖：加载、空数据、成功、校验失败、权限失败、依赖失败状态
4. `disabled` 明确不可用；`mock` 可识别；`live` 调用真实契约
5. 键盘、焦点、语义、对比度、替代文本、响应式、SEO metadata
6. 自检：`tsc --noEmit` + ESLint + 组件测试 + build

### Site Controller（集成）

- 两线均 DONE 后按 `契约 → Backend → Frontend` 顺序集成
- 联调：Frontend 从 Mock 切换到真实 API，验证主路径
- 任一方需要契约变更：提交变更请求 → Architect 评估 → 升级契约 → 同步双方

## 【常见问题处理】

- 契约不一致：停止相关实现，走变更请求，不私改契约
- 水合错误：移除 render-time 随机值、时区分支，补 SSR 一致性检查
- 4xx 被返回 500：按校验/认证/授权/冲突分类映射错误码
- 表单重复提交：前端抑制 + 服务端幂等双保险
- 私有字段泄漏：立即停止，改 DTO 白名单，扫描全部响应

## 【验收标准（DoD）】

- 实现与冻结契约一致，契约三元组匹配
- Backend：认证、授权、校验、幂等、事务、错误映射覆盖所有 live 接口
- Frontend：所有批准页面和状态可达，桌面/移动无溢出遮挡
- 联调通过：主路径端到端可用
- 双方自检门禁全过

## 【输出交付物】

- Prisma Schema + migrations + Route Handlers + Services + Repositories
- 页面、组件、样式、API client 使用层
- 双方测试文件与自检证据
- Agent reports + 变更请求记录

## 【阻断条件】

- 契约漂移且未走变更请求
- 任一方自检门禁未过
- live 功能仍依赖 Mock 数据

## 【证据命令】

```powershell
npm run lint
npm run typecheck
npm run test
npm exec -- prisma validate
node automation/site-validator-cli.mjs --manifest project-manifest.yaml --features feature-matrix.yaml --contract-file prisma/schema.prisma --contract-file openapi.yaml
node automation/artifact-scan-cli.mjs --root src
```

## 【时间指引】

目标 90-120 分钟（双线并行）。进度过半时 Site Controller 汇总一次状态。

## 【失败隔离】

单线失败只回滚该线改动，另一线继续；集成失败回退到集成前状态，保留双方分支。
