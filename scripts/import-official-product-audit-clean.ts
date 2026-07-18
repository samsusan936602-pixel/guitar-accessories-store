// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const AUDIT_ROOT = path.resolve(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const rejected = JSON.parse(
  await readFile(path.join(AUDIT_ROOT, "rejected-manifest.json"), "utf8"),
);
const accepted = JSON.parse(
  await readFile(path.join(AUDIT_ROOT, "accepted-manifest.json"), "utf8"),
);

function assertAuditPath(candidatePath) {
  const resolved = path.resolve(ROOT, candidatePath);
  if (!resolved.startsWith(`${AUDIT_ROOT}${path.sep}`)) {
    throw new Error(`Refusing out-of-scope removal: ${resolved}`);
  }
  return resolved;
}

let removedRejected = 0;
for (const candidate of rejected.candidates) {
  if (!candidate.localEvidenceImage) continue;
  await rm(assertAuditPath(candidate.localEvidenceImage), { force: true });
  removedRejected += 1;
}

const retainedOriginals = new Set(
  accepted.candidates
    .map((candidate) => candidate.localEvidenceImage)
    .filter(Boolean)
    .map((candidatePath) => path.resolve(ROOT, candidatePath)),
);
let removedStale = 0;
for (const directory of [
  path.join(AUDIT_ROOT, "evidence-images"),
  path.join(AUDIT_ROOT, "commons-directed", "evidence-images"),
  path.join(AUDIT_ROOT, "g7th-directed", "evidence-images"),
]) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = assertAuditPath(path.join(directory, entry.name));
    if (retainedOriginals.has(full)) continue;
    await rm(full, { force: true });
    removedStale += 1;
  }
}

for (const category of [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
]) {
  await rm(assertAuditPath(
    `data/raw/product-catalog/official-audit/${category}-contact-sheet.jpg`,
  ), { force: true });
}

console.log(
  JSON.stringify(
    {
      auditRoot: AUDIT_ROOT,
      removedRejectedOriginals: removedRejected,
      removedStaleOrUnreferencedOriginals: removedStale,
      removedDuplicateTopLevelContactSheets: 5,
    },
    null,
    2,
  ),
);
