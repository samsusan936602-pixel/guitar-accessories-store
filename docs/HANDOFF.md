# 项目交接文档 — SITE-12 吉他配件电商

**生成时间**: 2026-07-17（更新）
**当前阶段**: USER_REVIEW（用户审核中）
**契约版本**: v1

---

## 一、项目概况

| 项目 | 值 |
|------|-----|
| 站点 ID | SITE-12 |
| 项目名 | guitar-accessories-store |
| 定位 | Accessories for Everyday Musicians |
| 目标市场 | 美国 |
| 品类 | 吉他弦、拨片、变调夹、节拍器、琴弦盒/收纳 |
| 价格区间 | $7.99 - $149.99 |

## 二、技术栈

| 技术 | 版本 |
|------|------|
| 框架 | Next.js 15 (App Router) |
| 语言 | TypeScript |
| 数据库 | PostgreSQL 16 (Docker) |
| ORM | Prisma 7 |
| 样式 | Tailwind CSS v4 |
| 认证 | JWT (bcrypt + httpOnly cookie) |

## 三、已完成工作

### 3.1 规划阶段（DONE）
- 需求分析与方案设计
- 功能矩阵定义（14 个功能）
- OpenAPI 契约冻结（v1，32 个端点）
- 需求追踪矩阵（28 个验收标准）

### 3.2 构建阶段（DONE）
- **Backend**: 32 个 API 端点，分层架构（Route Handler → Service → Repository）
- **Frontend**: 16 个页面 + 16 个组件，响应式设计
- **Product**: 101 个商品 + 190 个 SKU 变体已导入数据库

### 3.3 商品数据扩充（DONE）
- 初始导入 25 个商品 → 扩充至 101 个商品
- 各品类数量：Guitar Strings 21、Picks 20、Capos 20、Metronomes 20、Cases & Storage 20
- 价格区间：$7.99 - $149.99
- SKU 前缀：GS-（琴弦）、PK-（拨片）、CP-（变调夹）、MT-（节拍器）、CS-（琴盒）

### 3.4 自审阶段（DONE）
- 第 1 轮 QA 自审：发现 12 个问题（2 P0, 4 P1, 6 P2）
- 修复所有 P0/P1 缺陷
- 第 2 轮复审：PASS_WITH_CONCERNS（15/15 API 测试通过）

## 四、已知遗留问题（P2）

| ID | 问题 | 影响 | 建议 |
|----|------|------|------|
| BUG-008 | 无 API 限流 | 登录/注册可能被暴力破解 | 部署时用 Nginx/Cloudflare 限流 |
| BUG-009 | JWT 无服务端黑名单 | 登出仅清除前端 token | 短期可接受，长期可加 refresh token |
| BUG-011 | 无自动化测试套件 | 回归测试依赖手动 | 后期补充 Playwright 测试 |
| BUG-013 | 商品图为占位图 | 视觉效果差 | 需替换为真实商品图 |

## 五、本地开发环境

### 启动步骤

```powershell
# 1. 启动 Docker Desktop（如未运行）
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"

# 2. 等待 Docker 就绪后，启动 PostgreSQL（如容器未运行）
docker start web12-postgres

# 3. 同步数据库 Schema
npx prisma db push

# 4. 导入商品数据（如需要）
npx -y tsx scripts/import-products.ts

# 5. 构建生产版本
npm run build

# 6. 启动服务器
npx next start -p 3199
```

### 测试账号

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 普通用户 | smoke-test@example.com | SmokeTest123! |
| 管理员 | admin@example.com | AdminDev123! |

> 管理员需手动提升角色：
> ```powershell
> docker exec web12-postgres psql -U web12_app -d guitar_accessories -c 'UPDATE "User" SET role = '\''ADMIN'\'' WHERE email = '\''admin@example.com'\'';'
> ```

## 六、关键文件路径

| 文件 | 说明 |
|------|------|
| `openapi.yaml` | 冻结的 API 契约（v1） |
| `prisma/schema.prisma` | 数据库 Schema |
| `feature-matrix.yaml` | 14 个功能定义 |
| `project-manifest.yaml` | 项目配置 |
| `docs/requirements/requirements-matrix.md` | 需求追踪矩阵 |
| `reports/qa-self-review.md` | QA 测试报告 |
| `data/products/products.json` | 商品数据 |
| `scripts/import-products.ts` | 商品导入脚本 |
| `.env` | 环境变量（DATABASE_URL, AUTH_SECRET） |
| `src/server/services/` | 后端服务层 |
| `src/app/` | 前端页面 |
| `src/components/` | 前端组件 |

## 七、环境变量（.env）

```
DATABASE_URL="postgresql://web12_app:web12_dev_only@localhost:5432/guitar_accessories?schema=public"
AUTH_SECRET="dev-secret-local-preview-only-web12"
```

> ⚠️ 部署时需更换为生产密钥

## 八、API 端点速查

| 模块 | 端点 | 认证 |
|------|------|------|
| 健康检查 | GET /api/health | 无 |
| 注册 | POST /api/auth/register | 无 |
| 登录 | POST /api/auth/login | 无 |
| 当前用户 | GET /api/auth/me | JWT |
| 商品列表 | GET /api/products | 无 |
| 商品详情 | GET /api/products/{slug} | 无 |
| 分类列表 | GET /api/categories | 无 |
| 购物车 | GET/POST/PATCH/DELETE /api/cart/* | JWT |
| 订单 | GET/POST /api/orders | JWT |
| 用户资料 | GET/PATCH /api/users/profile | JWT |
| 地址管理 | CRUD /api/users/addresses | JWT |
| 后台商品 | CRUD /api/admin/products | JWT+Admin |
| 后台订单 | GET/PATCH /api/admin/orders | JWT+Admin |
| 后台用户 | GET /api/admin/users | JWT+Admin |

## 九、后续工作建议

### 优先级 1：用户审核
- 在 `http://localhost:3199` 体验功能
- 反馈视觉/功能问题

### 优先级 2：修复反馈
- 视觉问题 → Frontend Agent
- 功能问题 → Backend Agent
- 商品数据 → Product Agent

### 优先级 3：部署准备
- 准备生产域名
- 准备 SSH 密钥和服务器
- 准备 Cloudflare Token（可选）
- 替换真实商品图

### 优先级 4：部署上线
- 部署到 AWS EC2
- 配置 Nginx 反向代理
- 配置 SSL 证书
- 配置域名解析

### 优先级 5：后续迭代
- 添加支付功能（Stripe）
- 添加邮件通知
- 添加自动化测试
- 添加监控和日志
