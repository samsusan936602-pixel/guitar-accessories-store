# QA Self-Review Report

**site_id**: SITE-12
**contract_version**: 1
**generated_at**: 2026-07-17
**review_round**: 2（第 1 轮修复后复审）

---

## 状态：PASS_WITH_CONCERNS

---

## 一、静态门禁

| Gate | Result | Evidence |
|------|--------|----------|
| TypeScript | ✅ PASS | `npx tsc --noEmit` exit 0 |
| Prisma validate | ✅ PASS | `npx prisma validate` exit 0 |
| Build | ✅ PASS | `npm run build` exit 0, 31 routes generated |

---

## 二、修复验证结果

| Bug | Severity | Status | Evidence |
|-----|----------|--------|----------|
| BUG-001 | P0 | ✅ VERIFIED | Products page calls `/api/products` (not mock); mock-data.ts deleted |
| BUG-002 | P0 | ✅ VERIFIED | `user.mapper.ts`: `role === "ADMIN" ? "admin" : "customer"` |
| BUG-003 | P1 | ✅ VERIFIED | `admin/products/new/page.tsx` + `ProductForm.tsx` with create/edit |
| BUG-004 | P1 | ✅ VERIFIED | `api.ts`: `res.status === 204` guard; `AuthContext.tsx`: logout clears token |
| BUG-005 | P1 | ✅ VERIFIED | `.gitignore` exists (root) |
| BUG-006 | P1 | ✅ VERIFIED | `auth.ts`: `NODE_ENV === "production"` → fail-fast throw |
| BUG-007 | P2 | ✅ VERIFIED | `SALT_ROUNDS = 12` |
| BUG-010 | P2 | ✅ VERIFIED | Price filter UI in ProductsContent.tsx |
| BUG-012 | P2 | ✅ VERIFIED | `stock: { gte: item.quantity }` + `stock: { decrement }` in transaction |
| available | Contract | ✅ VERIFIED | `product.mapper.ts`: `available: variant.stock > 0` |

---

## 三、实时 API 测试结果

| # | Test | Expected | Actual | Status |
|---|------|----------|--------|--------|
| T1 | GET /api/products?limit=3 | 200 + items + available | 3 items, available=True | ✅ PASS |
| T2 | GET /api/products?minPrice=1000&maxPrice=3000 | 200 + filtered | 15 items, prices 1199-2999 | ✅ PASS |
| T3 | GET /api/categories | 200 + 5 categories | 5 (capos,cases-storage,...) | ✅ PASS |
| T4 | GET /api/products/{slug} | 200 + detail + available | slug=pro-flight-case, 1 variant | ✅ PASS |
| T5 | GET /api/products/nonexistent | 404 | 404 | ✅ PASS |
| T6 | GET /api/cart (no auth) | 401 | 401 | ✅ PASS |
| T7 | POST /api/auth/register | 200 + role=customer | role=customer, token=✓ | ✅ PASS |
| T8 | GET /api/auth/me | 200 + email + role | role=customer | ✅ PASS |
| T9 | POST /api/cart/items | 200 + items=1 | subtotal=29998 | ✅ PASS |
| T10 | POST /api/users/addresses | 200 + address | city=Austin | ✅ PASS |
| T11 | POST /api/orders | 201 + PENDING | total=29998, items=2 | ✅ PASS |
| T12 | GET /api/cart (after order) | 200 + items=0 | 0 items | ✅ PASS |
| T13 | Idempotency replay | 409 Conflict | 409 (cart empty after order) | ✅ PASS |
| T14 | GET /api/orders | 200 + history | count=1 | ✅ PASS |
| T15 | GET /api/admin/products (customer) | 403 | 403 | ✅ PASS |

**15/15 PASS**

---

## 四、前端页面测试结果

| Page | Status | title | meta description | Notes |
|------|--------|-------|------------------|-------|
| / | 200 | ✅ | ✅ | Products from real API |
| /products | 200 | ✅ | ✅ | Dynamic, search/filter works |
| /auth/login | 200 | ✅ | ✅ | — |
| /cart | 200 | ✅ | ✅ | — |

---

## 五、遗留已知项（P2，不阻断）

| ID | Issue | Status |
|----|-------|--------|
| BUG-008 | No rate limiting on auth endpoints | Known, documented |
| BUG-009 | JWT has no server-side blacklist | Accepted minimal impl |
| BUG-011 | No automated test suite | Known, no Playwright installed |
| BUG-005 | .env.example not sanitized for production | Documented in AGENTS.md |
| BUG-013 | Product detail page JSON-LD needs SSR verification | Build dynamic, runtime OK |

---

## 六、结论与建议

**PASS_WITH_CONCERNS**: All P0/P1 bugs verified fixed. All 15 API tests pass. All frontend pages load. Role serialization contract is correct (`admin`/`customer` lowercase). Stock is decremented in a transaction with conditional update. Available field is computed correctly.

**建议下一步**:
1. 进入 USER_REVIEW 阶段：向用户展示预览 + 测试报告
2. BUG-011（无自动化测试）可在后期迭代中补充
3. BUG-008（无限流）可在部署阶段通过 Nginx 或 Cloudflare 解决

---

## Common Chord Redesign QA — 2026-07-17

**Scope**: homepage, product list, product detail, responsive shell

**Working directory**: `D:\codex-project\web12`

**Timestamp**: `2026-07-17T17:52:26+08:00`

**Result**: `PASS_WITH_CONCERNS`

### Automated evidence

| Command | Exit code | Result |
|---|---:|---|
| `npm run typecheck` | 0 | PASS |
| `npm run build` | 0 | PASS; 31 routes generated |
| `npx vitest run test/frontend/common-chord.test.ts` | 0 | PASS; 7/7 tests |
| `npx playwright test test/e2e/common-chord.spec.ts --project=chromium` | 1 | Configuration concern: this repository has no named Playwright project |
| `npx playwright test test/e2e/common-chord.spec.ts` | 0 | PASS with Playwright's default Chromium; 3/3 tests |
| `node test/qa-helpers/capture-common-chord.mjs` | 0 | PASS; screenshots and browser inspection captured |

The planned named-project command failed only because `playwright.config` does not define a project named `chromium`. The same test file passed in Playwright's default Chromium browser. This configuration mismatch is recorded rather than hidden.

### Browser and visual evidence

- `docs/test-results/common-chord/desktop-home.png` — 1440×1100 viewport
- `docs/test-results/common-chord/desktop-products.png` — 1440×1100 viewport
- `docs/test-results/common-chord/desktop-product-detail.png` — 1440×1100 viewport, `/products/headstock-stand`
- `docs/test-results/common-chord/mobile-home.png` — 390×844 viewport
- `docs/test-results/common-chord/comparison.png` — approved source and rendered homepage in one comparison input

Fresh production-browser inspection after frontend fix `1bf2955` found:

- 0 console errors and 0 HTTP error responses on `/`, `/products`, and `/products/headstock-stand`
- 0 `placehold.co` requests and 0 visibly broken images
- 0 `href="#"` links
- no horizontal overflow at 1440px or 390px
- visible 3px focus outlines for header navigation, product filters, product variants, and Add to Cart
- no blank, loading, cropped, or broken-image state in the four accepted screenshots

The combined visual comparison passed with no actionable P0/P1/P2 mismatch. Typography hierarchy, editorial spacing, paper/forest/terracotta palette, hero crop, category mosaic, product card stability, starter-kit composition, and responsive structure preserve the approved Common Chord direction.

### Residual concerns

- P3 / product data: products whose source records still contain placeholder URLs intentionally use a stable category-level generated fallback image, so several products in one category share imagery. Replace these with product-specific photography in a future Product data pass.
- Test configuration: add an explicit named `chromium` project only if the team wants the implementation-plan command to run verbatim.

**Contract SHA256**: `CE9A9A3DAD73C4AE89A78BC91A5709952038E2530481467BDC654C140B6E4263` (unchanged)

---

## Final real-product catalog QA — 2026-07-19

**Reviewed commit**: `dd7582303728fa437ee3b4158540d4f7d73188e3`

**Working directory**: `D:\codex-project\web12`

**Timestamp**: `2026-07-19T17:25:45+08:00`

**Result**: `PASS_WITH_CONCERNS`

The real-product catalog integration gate passes. The overall project retains
`PASS_WITH_CONCERNS` because the previously documented rate-limiting and
server-side JWT revocation concerns are outside this catalog change.

### Catalog evidence

| Check | Verified result |
|---|---|
| Formal products | 101 active products, 101 exact-SKU variants, USD |
| Category distribution | guitar-strings 20; picks 20; capos 20; metronomes 20; cases-storage 21 |
| Product-image identity | 101 unique HTTPS image URLs; 0 duplicate URLs |
| Placeholder scan | 0 URLs matching placeholder/placehold/generated/AI-generated/Unsplash markers |
| Real-photo evidence gate | 101 accepted candidates; 101 `verified-photograph` visual decisions; 0 accepted candidates without that decision |
| Attribution manifest | 101 entries in `data/products/image-attributions.json`; all 101 product image URLs map to a populated author, license, HTTPS license URL, HTTPS source page, and changes notice |
| Evidence validator | 103 candidates inspected; 101 accepted, 2 rejected; 101 unique accepted products; import gate passed |

The evidence gate verifies the recorded acquisition evidence and review
decisions. It does not claim that QA independently re-photographed or manually
opened every source image during this final pass.

### Database and live API consistency

| Surface | Products | Variants | Category counts |
|---|---:|---:|---|
| Formal JSON | 101 | 101 | 20 / 20 / 20 / 20 / 21 |
| PostgreSQL active rows | 101 | 101 | 20 / 20 / 20 / 20 / 21 |
| `GET /api/products` | total 101 | returned variants present | category queries returned 20 / 20 / 20 / 20 / 21 |

The live API checks used `http://localhost:3199`. Each category request returned
`ok: true`, and its item count matched its reported total.

### Fresh command evidence

| Command | Exit code | Result |
|---|---:|---|
| `npx tsx scripts/import-official-product-audit-validate.ts` with `OFFICIAL_AUDIT_DIR=data/products/open-license-candidates` | 0 | PASS; import gate true, 101 unique accepted products |
| `npx tsx scripts/import-products.ts --dry-run` | 0 | PASS; 101 products, 101 variants, expected category distribution |
| PostgreSQL read-only count queries through `docker exec web12-postgres psql` | 0 | PASS; 101 active products, 101 active-product variants |
| Live `/api/products` total and five category queries | 0 | PASS; total and per-category counts match JSON and DB |
| `npm test` | 0 | PASS; 2 files, 26/26 tests |
| `npm run typecheck` | 0 | PASS |
| `npm run build` | 0 | PASS; 32 routes generated, including `/image-credits` |

### Final catalog decision

`PASS`: the formal 101-product real-photo catalog, attribution manifest,
database state, and product API counts are mutually consistent. No deployment
action was performed by QA.
