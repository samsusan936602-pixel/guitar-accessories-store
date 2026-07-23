# 阶段 06：部署上线（DEPLOYING）

**负责 Agent**：DevOps（Site Controller 分派，用户授权后执行）

## 【输入数据】

- 用户审核通过的部署候选（commit + 制品）
- **用户在本阶段提供的凭证**：
  - 域名 + Cloudflare API Token（DNS/CDN）
  - Brevo API Key（邮件中转，如需要）
  - EC2 SSH 密钥 + 用户名 + 实例地址
  - 数据库凭据（node_server 模式如需要）
- `project-manifest.yaml` 中的 runtime mode

## 【核心执行逻辑】

1. **凭证收集**：列出本次部署需要的凭证清单请用户提供；凭证只注入服务器端 `shared/site.env`，不进代码/Git/日志/会话回显
2. **首次部署**：先跑 `bootstrap-server.sh`（创建运行用户、目录、Nginx/systemd 基础）——dry-run 确认后 `--apply`
3. **DNS 配置**：通过 CF API 配置域名解析指向 EC2；确认安全组 80/443 已开放（用户手动确认）
4. **日常发布**：
   - `deploy.ps1` dry-run → 列部署清单给用户确认 → `-Apply`
   - 时间戳 release → 锁定依赖安装 → 远端完整构建 →（node_server）向后兼容 migration → 原子切换 current → 重启本站 systemd unit
5. **验证**：`verify-production.sh` 健康检查 + 主页 + 关键 API + TLS + 安全头
6. **失败自动回滚**：`rollback.sh` 只回滚本站 release，确认上一版本恢复
7. **交付报告**：访问地址、release ID、健康检查结果、脱敏日志摘要

## 【模式差异】

| | `static_export` | `node_server` |
|---|---|---|
| 构建产物 | `out/` | `.next/` |
| Nginx | 直接服务静态文件 | 反向代理到应用端口 |
| systemd | 不需要 | 必需 |
| migration | 不需要 | 锁内执行，向后兼容 |

## 【常见问题处理】

- 健康检查失败：查 journal、端口、env、数据库连接；健康窗口内无法恢复则回滚
- Migration 失败：停止切换，保留快照；优先安全前滚
- DNS 未生效：区分 origin 直连与 Cloudflare 代理分别验证
- 证书问题：确认 CF 代理模式（Flexible/Full）与 origin 证书匹配
- 凭证无效：报告现象请用户核对，不重试超过一次

## 【验收标准（DoD）】

- FQDN、TLS、主页、关键 API、健康检查全部正常
- 生产构建无 secret、PII、Mock 成功文案
- 回滚路径已验证（上一稳定版本可识别）
- 部署报告已交付用户

## 【输出交付物】

- 线上访问地址 + release ID
- 部署/健康/验证证据（脱敏）
- 更新后的 `current-state.yaml`（状态 → DONE）

## 【阻断条件】

- 用户未明确授权部署
- 凭证缺失或无效
- 首次部署但 bootstrap 未完成
- QA 门禁或用户审核未通过
- **合规页面缺失**：以下页面必须存在且有内容，缺失任一则阻止部署：
  - `/privacy` — 隐私政策
  - `/returns` — 退换货政策
  - `/contact` — 联系方式（邮箱/电话/表单至少一种）
  - 检查方法：`curl -s https://<fqdn>/privacy | grep -c '<main'`（确认有实际内容而非空白页）

## 【证据命令】

```powershell
.\automation\deploy.ps1 -SiteId <site-id> -SourcePath . -RuntimeMode <mode> `
  -SiteRoot /var/www/<site> -ReleaseRoot /var/www/<site>/releases `
  -CurrentPath /var/www/<site>/current -SharedPath /var/www/<site>/shared `
  -RemoteHost <ssh-target> -HealthUrl https://<fqdn>/healthz
```

```bash
bash automation/verify-production.sh --health-url https://<fqdn>/healthz --attempts 5
```

默认 dry-run；正式执行追加 `-Apply` / `--apply`。`node_server` 另传 `-SystemdUnit` 与 `-MigrationLockKey`。

## 【时间指引】

目标 30-45 分钟（含 DNS 生效等待）。

## 【失败隔离】

回滚只切换本站 release/current/服务；不重启服务器、不影响同机其他站点。
