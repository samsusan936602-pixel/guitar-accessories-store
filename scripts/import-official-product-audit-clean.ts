// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const AUDIT_ROOT = path.resolve(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const CACHE_ROOT = path.resolve(
  ROOT,
  ".agent-runtime",
  "product-media-audit-cache",
  "official-audit",
);

async function main() {
  const candidates = JSON.parse(
    await readFile(path.join(AUDIT_ROOT, "candidates.json"), "utf8"),
  ).candidates;
  let bytes = 0;
  const missing = [];

  for (const candidate of candidates) {
    const resolved = path.resolve(ROOT, candidate.localEvidenceImage ?? "");
    if (
      resolved !== CACHE_ROOT &&
      !resolved.startsWith(CACHE_ROOT + path.sep)
    ) {
      missing.push(`${candidate.auditId}: evidence is outside ignored cache`);
      continue;
    }
    try {
      bytes += (await stat(resolved)).size;
    } catch {
      missing.push(`${candidate.auditId}: evidence file is missing`);
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: "non-destructive-cache-audit",
        cacheRoot: path.relative(ROOT, CACHE_ROOT).replaceAll("\\", "/"),
        referencedFiles: candidates.length,
        referencedBytes: bytes,
        missing,
        note:
          "Evidence files are intentionally preserved for validator SHA/dimension checks; downloaded originals are not tracked by Git.",
      },
      null,
      2,
    ),
  );
  if (missing.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
