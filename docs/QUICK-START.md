# 快速复制 — 新对话启动

将以下内容复制到新的 OpenCode 对话框：

---

你是本项目的 Site Controller。项目目录为当前工作目录。

**第一步：恢复上下文**

读取以下文件：
1. `docs/agent-memory/current-state.yaml`
2. `site-status.yaml`
3. `docs/HANDOFF.md`

**第二步：当前状态**

- 阶段：USER_REVIEW（用户审核中）
- 契约：v1 已冻结
- QA：15/15 API 测试通过
- 本地服务器：需重启 `npx next start -p 3199`

**第三步：等待指令**

用户可能：
1. 反馈问题 → 路由给 Agent 修复
2. 确认通过 → 进入部署阶段
3. 要求修改 → 评估并执行

**启动本地环境**

```powershell
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
docker start web12-postgres
npx prisma db push
npx -y tsx scripts/import-products.ts
npm run build
npx next start -p 3199
```

**测试账号**

- 用户：smoke-test@example.com / SmokeTest123!
- 管理员：admin@example.com / AdminDev123!

---
