// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const file = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
  "candidates.json",
);
const audit = JSON.parse(await readFile(file, "utf8"));
const missing = audit.candidates.filter(
  (candidate) =>
    candidate.supplier === "Jade MC Australia" && !candidate.modelOrSku,
);

async function fetchProduct(url) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await fetch(`${url}.js`, {
      headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return await response.json();
    if (response.status !== 429 || attempt === 4) return null;
    await new Promise((resolve) => setTimeout(resolve, attempt * 4_000));
  }
  return null;
}

for (const [index, candidate] of missing.entries()) {
  await new Promise((resolve) => setTimeout(resolve, 2_000));
  const product = await fetchProduct(
    candidate.procurementEvidence.officialProductUrl,
  );
  const variant = product?.variants?.[0] ?? null;
  if (variant?.sku) {
    candidate.modelOrSku = variant.sku;
    candidate.procurementEvidence.availability =
      variant.available ?? product.available ?? null;
    candidate.procurementEvidence.priceCents =
      variant.price ?? product.price ?? null;
    candidate.procurementEvidence.skuEnrichedAt = new Date().toISOString();
  }
  console.log(
    `${index + 1}/${missing.length} ${candidate.auditId}: ${candidate.modelOrSku ?? "still missing"}`,
  );
}

await writeFile(file, `${JSON.stringify(audit, null, 2)}\n`);
