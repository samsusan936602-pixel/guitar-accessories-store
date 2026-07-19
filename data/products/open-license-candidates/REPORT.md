# Open-license real-product subset

Generated: 2026-07-19T08:49:02.000Z

This independent evidence pool contains **101 accepted exact-SKU real products** and **2 rejected candidate**. Elliott McKinney remains rejected because its live purchase page lacked an explicit in-stock assertion. Image binaries remain in the gitignored `.agent-runtime` cache. Jade retailer images are included only under the distributor's explicit catalog-syndication language.

Accepted images must have an original longest edge of at least **1200px**. No image is upsampled or AI-enhanced; the 1199px boundary is covered by a negative validation fixture.

| Product | Import SKU | Site price/stock | Procurement provenance |
| --- | --- | --- | --- |
| Korg MA-2 Black/Red | MA-2-BKRD | USD 19.99 / 40 | Korg UK GBP 16.00, in stock |
| BOSS DB-90 | DB-90 | USD 149.99 / 24 | Sweetwater USD 159.99, in stock |
| D'Addario EXL110-7 | EXL110-7 | USD 8.99 / 80 | Thomann USD 8.30, in stock |
| Ernie Ball 2221 | 2221 | USD 8.99 / 100 | Thomann GBP 4.99, in stock |

`import-ready.json` now matches the formal importer shape: one USD currency, all five category declarations, and variants with integer prices in 799–14999 and stock in 10–200. Procurement originals remain in provenance and are not presented as USD conversions.

`attributions.json` is a required downstream integration input. Product has not modified the frontend; the controller must route display integration to Frontend before activation. The subset remains DRAFT and does not replace `data/products/products.json`, write the database, or satisfy the 101-product quota.
