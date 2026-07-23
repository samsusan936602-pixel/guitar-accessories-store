# 需求追踪矩阵 - Guitar Accessories E-Commerce

**site_id**: SITE-12
**contract_version**: 1
**generated_at**: 2026-07-16

## 一、功能清单

| Feature ID | 功能名称 | 状态 | 路由 | 数据源 | runtime |
|------------|---------|------|------|--------|---------|
| FEAT-CATALOG-001 | 商品目录浏览 | live | /products, /products/[slug] | database | node_server |
| FEAT-CATALOG-002 | 商品搜索与筛选 | live | /products, /api/products | database | node_server |
| FEAT-AUTH-001 | 用户注册 | live | /auth/register | database | node_server |
| FEAT-AUTH-002 | 用户登录/登出 | live | /auth/login, /auth/logout | database | node_server |
| FEAT-CART-001 | 购物车管理 | live | /cart | database | node_server |
| FEAT-ORDER-001 | 创建订单 | live | /checkout | database | node_server |
| FEAT-ORDER-002 | 订单历史与详情 | live | /account/orders, /account/orders/[id] | database | node_server |
| FEAT-USER-001 | 个人资料管理 | live | /account/profile | database | node_server |
| FEAT-USER-002 | 地址管理 | live | /account/addresses | database | node_server |
| FEAT-ADMIN-001 | 后台商品管理 | live | /admin/products, /admin/products/[id] | database | node_server |
| FEAT-ADMIN-002 | 后台订单管理 | live | /admin/orders, /admin/orders/[id] | database | node_server |
| FEAT-ADMIN-003 | 后台用户查看 | live | /admin/users | database | node_server |
| FEAT-PAYMENT-001 | 在线支付 | disabled | — | none | node_server |
| FEAT-SYSTEM-001 | 健康检查 | live | /api/health | none | node_server |

## 二、验收标准追踪

### 商品目录

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-CATALOG-001 | 商品列表页展示商品卡片（图片、名称、价格、品牌） | FEAT-CATALOG-001 | GET /api/products |
| AC-CATALOG-002 | 商品详情页展示完整信息（多图、描述、SKU 变体、库存） | FEAT-CATALOG-001 | GET /api/products/{slug} |
| AC-CATALOG-003 | 商品分类页按分类展示商品 | FEAT-CATALOG-001 | GET /api/products?category={slug} |
| AC-CATALOG-004 | 支持关键词搜索商品（名称、描述） | FEAT-CATALOG-002 | GET /api/products?q={keyword} |
| AC-CATALOG-005 | 支持分类、价格区间筛选 | FEAT-CATALOG-002 | GET /api/products?category=&minPrice=&maxPrice= |
| AC-CATALOG-006 | 支持排序（价格升/降、最新、名称） | FEAT-CATALOG-002 | GET /api/products?sort={sort} |

### 用户认证

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-AUTH-001 | 用户可使用邮箱+密码注册 | FEAT-AUTH-001 | POST /api/auth/register |
| AC-AUTH-002 | 注册后自动登录，返回 JWT token | FEAT-AUTH-001 | POST /api/auth/register |
| AC-AUTH-003 | 用户可使用邮箱+密码登录 | FEAT-AUTH-002 | POST /api/auth/login |
| AC-AUTH-004 | 登录成功返回 JWT token | FEAT-AUTH-002 | POST /api/auth/login |
| AC-AUTH-005 | 用户可登出，token 失效 | FEAT-AUTH-002 | POST /api/auth/logout |

### 购物车

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-CART-001 | 登录用户可将商品变体加入购物车 | FEAT-CART-001 | POST /api/cart/items |
| AC-CART-002 | 可修改购物车中商品数量 | FEAT-CART-001 | PATCH /api/cart/items/{itemId} |
| AC-CART-003 | 可从购物车删除商品 | FEAT-CART-001 | DELETE /api/cart/items/{itemId} |
| AC-CART-004 | 可清空购物车 | FEAT-CART-001 | POST /api/cart/clear |
| AC-CART-005 | 购物车显示小计金额（美分） | FEAT-CART-001 | GET /api/cart |

### 订单

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-ORDER-001 | 用户可从购物车创建订单 | FEAT-ORDER-001 | POST /api/orders |
| AC-ORDER-002 | 创建订单需选择收货地址 | FEAT-ORDER-001 | POST /api/orders |
| AC-ORDER-003 | 订单创建后扣减库存、清空购物车 | FEAT-ORDER-001 | POST /api/orders |
| AC-ORDER-004 | 用户可查看订单列表 | FEAT-ORDER-002 | GET /api/orders |
| AC-ORDER-005 | 用户可查看订单详情（含商品明细、地址） | FEAT-ORDER-002 | GET /api/orders/{orderId} |

### 用户中心

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-USER-001 | 用户可查看和修改个人资料（姓名、邮箱） | FEAT-USER-001 | GET/PATCH /api/users/profile |
| AC-USER-002 | 用户可添加、编辑、删除收货地址 | FEAT-USER-002 | CRUD /api/users/addresses |
| AC-USER-003 | 用户可设置默认收货地址 | FEAT-USER-002 | PATCH /api/users/addresses/{id} |

### 后台管理

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-ADMIN-001 | 管理员可查看所有商品列表 | FEAT-ADMIN-001 | GET /api/admin/products |
| AC-ADMIN-002 | 管理员可创建新商品（含变体） | FEAT-ADMIN-001 | POST /api/admin/products |
| AC-ADMIN-003 | 管理员可编辑商品信息 | FEAT-ADMIN-001 | PATCH /api/admin/products/{id} |
| AC-ADMIN-004 | 管理员可删除商品 | FEAT-ADMIN-001 | DELETE /api/admin/products/{id} |
| AC-ADMIN-005 | 管理员可查看所有订单 | FEAT-ADMIN-002 | GET /api/admin/orders |
| AC-ADMIN-006 | 管理员可更新订单状态 | FEAT-ADMIN-002 | PATCH /api/admin/orders/{id} |
| AC-ADMIN-007 | 管理员可查看用户列表 | FEAT-ADMIN-003 | GET /api/admin/users |

### 支付

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-PAYMENT-001 | 在线支付功能暂不启用（预留接口） | FEAT-PAYMENT-001 | — |

### 系统

| 验收 ID | 验收条件 | 关联 Feature | API 端点 |
|---------|---------|-------------|---------|
| AC-SYSTEM-001 | 健康检查端点返回 200 + status: ready | FEAT-SYSTEM-001 | GET /api/health |

## 三、API 端点清单

| 方法 | 路径 | 认证 | 标签 |
|------|------|------|------|
| GET | /api/health | — | System |
| POST | /api/auth/register | — | Auth |
| POST | /api/auth/login | — | Auth |
| POST | /api/auth/logout | JWT | Auth |
| GET | /api/auth/me | JWT | Auth |
| GET | /api/users/profile | JWT | Users |
| PATCH | /api/users/profile | JWT | Users |
| GET | /api/users/addresses | JWT | Users |
| POST | /api/users/addresses | JWT | Users |
| GET | /api/users/addresses/{addressId} | JWT | Users |
| PATCH | /api/users/addresses/{addressId} | JWT | Users |
| DELETE | /api/users/addresses/{addressId} | JWT | Users |
| GET | /api/products | — | Products |
| GET | /api/products/{slug} | — | Products |
| GET | /api/categories | — | Categories |
| GET | /api/cart | JWT | Cart |
| POST | /api/cart/items | JWT | Cart |
| PATCH | /api/cart/items/{itemId} | JWT | Cart |
| DELETE | /api/cart/items/{itemId} | JWT | Cart |
| POST | /api/cart/clear | JWT | Cart |
| GET | /api/orders | JWT | Orders |
| POST | /api/orders | JWT | Orders |
| GET | /api/orders/{orderId} | JWT | Orders |
| GET | /api/admin/products | JWT+Admin | Admin Products |
| POST | /api/admin/products | JWT+Admin | Admin Products |
| GET | /api/admin/products/{productId} | JWT+Admin | Admin Products |
| PATCH | /api/admin/products/{productId} | JWT+Admin | Admin Products |
| DELETE | /api/admin/products/{productId} | JWT+Admin | Admin Products |
| GET | /api/admin/orders | JWT+Admin | Admin Orders |
| GET | /api/admin/orders/{orderId} | JWT+Admin | Admin Orders |
| PATCH | /api/admin/orders/{orderId} | JWT+Admin | Admin Orders |
| GET | /api/admin/users | JWT+Admin | Admin Users |

**总计**: 32 个端点

## 四、数据实体

| 实体 | 说明 | 关键字段 |
|------|------|---------|
| User | 用户 | id, email, name, passwordHash, role, createdAt |
| Address | 收货地址 | id, userId, label, recipient, line1, line2, city, region, postalCode, countryCode, isDefault |
| Category | 商品分类 | id, slug, name |
| Product | 商品 | id, slug, name, description, categorySlug, imageUrl, images, brand, createdAt |
| ProductVariant | 商品变体 | id, productId, sku, name, priceMinor, currency, stock |
| CartItem | 购物车项 | id, userId, variantId, quantity |
| Order | 订单 | id, userId, status, currency, subtotalMinor, totalMinor, shippingAddressId, note, createdAt |
| OrderItem | 订单明细 | id, orderId, variantId, productName, variantName, sku, priceMinor, quantity |

## 五、认证与授权

- **认证方式**: JWT Bearer Token
- **Token 有效期**: 建议 7 天
- **密码存储**: bcrypt (cost=12)
- **角色**: `customer`（默认）、`admin`
- **授权规则**: `/api/admin/*` 仅 `admin` 角色可访问

## 六、错误码

| 错误码 | HTTP 状态码 | 说明 |
|--------|------------|------|
| VALIDATION_ERROR | 400 | 请求参数校验失败 |
| UNAUTHENTICATED | 401 | 未认证 |
| FORBIDDEN | 403 | 无权限 |
| NOT_FOUND | 404 | 资源不存在 |
| CONFLICT | 409 | 资源冲突（如邮箱已注册、库存不足） |
| RATE_LIMITED | 429 | 请求频率超限 |
| DEPENDENCY_FAILED | 502 | 依赖服务不可用 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |

## 七、风险与建议

| 风险 | 级别 | 建议 |
|------|------|------|
| 用户密码安全 | 高 | bcrypt cost=12，强制密码最小长度 8 |
| 库存并发扣减 | 高 | 订单创建时使用数据库事务 + 行锁 |
| JWT 密钥管理 | 高 | 使用环境变量，不硬编码 |
| 管理员权限控制 | 中 | 后台路由中间件校验 role=admin |
| 商品图片存储 | 中 | 初期可本地存储，后期迁移到 S3/R2 |
| 搜索性能 | 低 | 初期用 PostgreSQL ILIKE，后期可加全文索引 |
| 支付功能预留 | 低 | API 结构已预留，实现时补充支付网关集成 |
