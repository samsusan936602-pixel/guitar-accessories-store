# Open-license real-product subset

Generated: 2026-07-19T06:38:20.384Z

This independent batch contains **4 accepted, exact-SKU real products**. All four images are real photographs, unwatermarked, complete enough to identify the offered item, and at least 1600 px on the longest edge. Original image binaries remain in the gitignored `.agent-runtime` cache and are not committed.

| Product | Category | Open image rights | Public procurement evidence |
| --- | --- | --- | --- |
| Korg MA-2 Black/Red | metronomes | CC BY-SA 4.0, Multicherry | Korg UK, GBP 16.00, in stock |
| BOSS DB-90 | metronomes | CC BY-SA 3.0, Dhscommtech | Sweetwater, USD 159.99, in stock |
| D'Addario EXL110-7 | guitar-strings | CC BY-SA 2.0, Mekkjp from Japan | Thomann, USD 8.30, in stock |
| Ernie Ball P02221 / 2221 | guitar-strings | CC BY-SA 4.0, Skimel | Thomann, GBP 4.99, in stock |

The two string-package photographs retain their real contextual backgrounds; no generative or semantic editing was applied. The relaxed background rule does not relax exact-SKU, rights, photograph-origin, resolution, completeness, watermark, procurement, or evidence-binding gates.

## Integration status

`import-ready.json` is deliberately marked `importAuthorized: false`. It does not replace `data/products/products.json`, write the database, or claim that the five-category/101-product quota is met. Unknown stock quantities remain `null`; no inventory count was invented.

## Reproduce

```powershell
npx tsx scripts/import-open-license-product-batch.ts
$env:OFFICIAL_AUDIT_DIR='data/products/open-license-candidates'
npx tsx scripts/import-official-product-audit-validate.ts
npx tsx scripts/import-official-product-audit-validate-negative.ts
```
