# 阶段 04：Agent 自审（SELF_REVIEW）

**负责 Agent**：QA（Site Controller 分派）

## 【输入数据】

- Backend / Frontend / Product 全部 DONE 的集成候选
- 需求追踪矩阵、`feature-matrix.yaml`、冻结契约三元组
- 测试视口清单（桌面 1440px + 移动 390px）

## 【核心执行逻辑】

1. 干净环境安装锁定依赖，运行完整门禁（lint / typecheck / unit / contract / E2E / build）
2. E2E 覆盖：主路径、权限、校验、空/错/慢状态、幂等、多视口
3. 验证 `disabled/mock/live` 与 UI/网络/数据库真实行为一致
4. 扫描源码与构建产物：secret、PII、内部字段、Mock 成功文案、测试文案
5. 如有商品数据：抽查商品页展示（名称/价格/变体/图片清晰度）
6. 发现 Bug → 结构化报告（按 ROLE.md 格式）→ Site Controller 路由给对应 Agent → 修复后回归
7. 全部通过 → 生成**用户审核材料包**

## 【用户审核材料包】（本阶段最终交付）

1. 本地预览地址（`npm run dev`）或构建产物启动方式
2. 关键页面截图（桌面 + 移动，Playwright 自动截取）
3. 测试报告摘要：通过 X 项 / 覆盖范围
4. 已完成功能清单（对照需求追踪矩阵，逐项打勾）
5. 已知限制与风险（如水印待裁决图片、mock 功能清单）

## 【常见问题处理】

- 单测通过但 E2E 失败：用 requestId、网络、服务端日志定位层级，最小路径复现再修复
- 间歇失败：固定时区/随机种子/测试数据，收集新证据；不得盲目重跑至通过
- 构建产物泄密：立即阻断，删除敏感产物，追踪来源，重新构建扫描
- Bug 修复两次仍失败：升级 Site Controller 裁决，不无限循环

## 【验收标准（DoD）】

- 全部门禁命令退出码 0
- 关键流程有 E2E、错误路径与多视口证据
- 无 Critical/High 未关闭缺陷
- Secret/PII/Mock 文案扫描通过
- 用户审核材料包完整

## 【输出交付物】

- 完整测试报告 + 多视口截图
- Bug 清单与修复记录
- 用户审核材料包（提交给 Site Controller 转交用户）

## 【阻断条件】

- 任何必需测试失败
- 存在未关闭 Critical/High 缺陷
- 构建产物含密钥/PII/Mock 成功文案

## 【证据命令】

```powershell
npm ci
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
node automation/artifact-scan-cli.mjs --root out --forbid "preview only"
node automation/site-validator-cli.mjs --manifest project-manifest.yaml --features feature-matrix.yaml --evidence dod-evidence.yaml --contract-file prisma/schema.prisma --contract-file openapi.yaml
```

产物根目录按 runtime mode 使用 `out` 或 `.next`。

## 【时间指引】

目标 40-60 分钟。失败聚类后优先修复阻断问题。

## 【失败隔离】

只清理本次测试的临时数据/进程；保留失败证据；不影响开发分支。
