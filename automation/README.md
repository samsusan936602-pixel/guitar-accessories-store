# 自动化工具

本目录把"首次服务器初始化"和"日常发布"分成两条流程。除只读的本地预检外，所有可能修改 Git、服务器、数据库或网络状态的脚本默认都是 dry-run；只有显式传入 `-Apply` 或 `--apply` 才执行。

本工具链最低要求 Node.js 20.19；推荐使用当前受支持的 LTS 版本并由项目锁定 Prisma、Redocly CLI 与其他构建依赖。

## 安全边界

- `site_root` 是单站根目录；`release_root`、`current_path`、`shared_path` 是其下三个显式且互不相同的路径，例如 `/var/www/<site>/releases`、`/var/www/<site>/current`、`/var/www/<site>/shared`。
- 打包过程排除 `.env*`、私钥、`.agent-runtime`、`.git`、依赖目录和旧构建目录；服务器必须在完整源代码上重新安装锁定依赖并构建。
- 生产密钥只放在服务器端 `shared/site.env`，不进入包、脚本、模板或 Git。
- 每台服务器用 `flock` 串行部署；每个数据库集群另用 migration lock 串行迁移。
- 回滚只切换目标站点的 `current` symlink 和对应服务，绝不重启整台服务器或删除其他站点内容。
- 多站在同一服务器时必须唯一：项目路径、端口、FQDN、数据库名/用户、systemd unit、Nginx server name 和 release root。

## 1. 初始化网站

默认只显示关键计划与汇总，追加 `-Apply` 才写入；已有文件一律保留。需要完整文件清单时添加 `-Verbose`：

```powershell
.\initialize-site.ps1 -TargetPath D:\Sites\my-site `
  -SiteId SITE-A -SiteSlug my-site -Fqdn my-site.example.invalid `
  -LocalPort 3101 -Mode preview -RuntimeMode static_export
# 审核后对同一命令追加 -Apply
```

`initialize-site.ps1` 生成完整站点布局（AGENTS.md、RULES.md、六阶段文档、6 Agent 角色定义、Site Controller 提示词、契约模板、记忆模板和本目录工具），并保留现有 `package.json`、Prisma、OpenAPI、AGENTS 或其他业务文件。任何 `SKIP_EXISTING` 都需要人工确认是否必须合并。

运行测试：

```powershell
npm test
```

## 2. 站点契约与公开产物验证

六阶段证据命令假设本目录位于网站项目根目录的 `automation/`。站点结构校验器检查 manifest、功能矩阵、契约三元组、ownership 和 DoD evidence 的一致性：

```powershell
node .\site-validator-cli.mjs --manifest ..\project-manifest.yaml `
  --features ..\feature-matrix.yaml --ownership ..\ownership.yaml `
  --evidence ..\dod-evidence.yaml --contract-file ..\prisma\schema.prisma `
  --contract-file ..\openapi.yaml
```

冻结前可用 `--print-contract-sha` 输出契约哈希。公开产物扫描器阻断 `.env*`、source map、私钥、常见 token/连接串和项目自定义禁用词：

```powershell
node .\artifact-scan-cli.mjs --root ..\out --forbid "<历史品牌>" --forbid "<测试成功文案>"
```

禁用词必须在需求阶段按项目显式提供；通用扫描不能替代 claims、PII、素材权利和公共 DTO 的人工/测试审查。

`validator-cli.mjs` 校验多站资源隔离（同服务器多站时使用）：要求至少一个站点，校验端口、FQDN、数据库名/schema/用户、服务名、路径和日志标识唯一。开发阶段用 `--dev` 跳过部署字段校验。

## 3. Worktree Bootstrap Gate（可选）

先完成项目初始化、基础构建和契约提交，再运行：

```powershell
.\create-site-worktrees.ps1 -RepositoryPath <repo> -SiteId <site-id>
.\create-site-worktrees.ps1 -RepositoryPath <repo> -SiteId <site-id> -Apply
```

脚本要求 Git 仓库有可解析的基线 commit 且主 worktree 完全干净。默认只显示 Backend、Frontend、QA 的分支和目录计划；`-Apply` 才创建。OpenCode subagent 模式下通常不需要 worktree，直接在主工作区分派即可。

## 4. 一次性服务器初始化

```bash
sudo ./bootstrap-server.sh \
  --site-id '<site-id>' \
  --app-user '<app-user>' \
  --site-root '/var/www/<site>' \
  --release-root '/var/www/<site>/releases' \
  --current-path '/var/www/<site>/current' \
  --shared-path '/var/www/<site>/shared' \
  --runtime-mode node_server
```

审核输出后添加 `--apply`。只有在明确允许 apt 修改时才同时添加 `--install-packages`。数据库、DNS、TLS 和密钥配置仍需各自获授权并独立完成。根据运行模式渲染 `nginx-static.conf.template` 或 `nginx-node.conf.template`；只有 Node 模式安装 `website.service.template`。

## 5. 日常发布

Windows 入口先 dry-run：

```powershell
.\deploy.ps1 `
  -SiteId '<site-id>' `
  -SourcePath '<repo>' `
  -RuntimeMode node_server `
  -SiteRoot '/var/www/<site>' `
  -ReleaseRoot '/var/www/<site>/releases' `
  -CurrentPath '/var/www/<site>/current' `
  -SharedPath '/var/www/<site>/shared' `
  -RemoteHost '<ssh-target>' `
  -IdentityFile '<path-to-ssh-private-key>' `
  -ServerLockKey '<server-key>' `
  -MigrationLockKey '<database-cluster-key>' `
  -SystemdUnit '<site-unit>' `
  -HealthUrl 'https://<fqdn>/healthz'
```

核对计划后添加 `-Apply`。流程为：源码打包 → 上传 → 时间戳 release → 锁定依赖安装 → 完整远端构建 →（Node/Prisma）锁内 migration → 原子切换 `current` → 单站服务/Nginx reload → 健康检查 → 失败时单站回滚 → 仅保留最近三个 release。

静态模式不得传 systemd unit 或 migration lock，构建必须产生 `out/`；Node 模式必须传 systemd unit，构建必须产生 `.next/`。

## 6. 验证、回滚与数据库恢复

这些命令也默认 dry-run：

```bash
./verify-production.sh --health-url 'https://<fqdn>/healthz'
./rollback.sh --site-id '<site-id>' --site-root '/var/www/<site>' \
  --release-root '/var/www/<site>/releases' --current-path '/var/www/<site>/current' \
  --runtime-mode node_server --systemd-unit '<site-unit>' \
  --server-lock-key '<server-key>' --health-url 'https://<fqdn>/healthz'
./restore-database.sh --database-name '<db>' --database-user '<role>' \
  --backup-file '<backup>' --cluster-lock-key '<cluster>' --confirm-database '<db>'
```

执行前需追加 `--apply`。数据库恢复要求确认值与目标数据库完全一致，使用 PostgreSQL 自身的安全凭据机制，不接受命令行密码；恢复前必须另行验证备份和恢复点。
