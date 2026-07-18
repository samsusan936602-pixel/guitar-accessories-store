// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const DIR = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const categories = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];
const allowedRightsScopes = new Set([
  "explicit-retailer-catalog-syndication",
  "creative-commons-commercial-reuse",
  "public-domain",
  "explicit-catalog-transfer-language",
]);

function duplicateIds(rows) {
  const seen = new Set();
  return rows
    .map((row) => row.auditId)
    .filter((id) => seen.has(id) || !seen.add(id));
}

async function main() {
  const [
    candidatesDoc,
    sourcesDoc,
    acceptedDoc,
    rejectedDoc,
    visualDoc,
  ] = await Promise.all(
    [
      "candidates.json",
      "source-audit.json",
      "accepted-manifest.json",
      "rejected-manifest.json",
      path.join("review", "visual-decisions.json"),
    ].map(async (file) =>
      JSON.parse(await readFile(path.join(DIR, file), "utf8"))
    ),
  );

  const errors = [];
  const candidates = candidatesDoc.candidates ?? [];
  const accepted = acceptedDoc.candidates ?? [];
  const rejected = rejectedDoc.candidates ?? [];
  const visuals = visualDoc.decisions ?? [];
  const candidateIds = candidates.map((row) => row.auditId);
  const acceptedIds = accepted.map((row) => row.auditId);
  const rejectedIds = rejected.map((row) => row.auditId);
  const visualIds = visuals.map((row) => row.auditId);

  for (const [label, rows] of [
    ["candidates", candidates],
    ["accepted", accepted],
    ["rejected", rejected],
    ["visual decisions", visuals],
  ]) {
    const duplicates = duplicateIds(rows);
    if (duplicates.length) {
      errors.push(`${label} contains duplicate auditId(s): ${duplicates.join(", ")}`);
    }
  }

  const sorted = (values) => [...values].sort().join("\n");
  if (
    sorted(candidateIds) !== sorted([...acceptedIds, ...rejectedIds]) ||
    acceptedIds.some((id) => rejectedIds.includes(id))
  ) {
    errors.push(
      "accepted/rejected manifests are not an exact disjoint auditId partition of candidates",
    );
  }
  if (sorted(candidateIds) !== sorted(visualIds)) {
    errors.push("visual decisions do not exactly match candidate auditIds");
  }

  const candidateById = new Map(
    candidates.map((candidate) => [candidate.auditId, candidate]),
  );
  const visualById = new Map(
    visuals.map((decision) => [decision.auditId, decision]),
  );
  for (const row of [...accepted, ...rejected]) {
    const canonical = candidateById.get(row.auditId);
    if (canonical && JSON.stringify(row) !== JSON.stringify(canonical)) {
      errors.push(`${row.auditId}: manifest record differs from candidates.json`);
    }
  }

  if (!sourcesDoc.reproducibility?.procedure?.length) {
    errors.push("source audit lacks reproducible procedure");
  }
  if (!sourcesDoc.claimScope?.includes("no claim")) {
    errors.push("source audit does not explicitly limit its completeness claim");
  }

  for (const candidate of candidates) {
    const prefix = candidate.auditId;
    const visual = visualById.get(prefix);
    if (!categories.includes(candidate.category)) {
      errors.push(`${prefix}: invalid category`);
    }
    if (!candidate.modelOrSku) errors.push(`${prefix}: missing model/SKU`);

    const imagePath = path.resolve(ROOT, candidate.localEvidenceImage ?? "");
    let buffer;
    try {
      buffer = await readFile(imagePath);
    } catch {
      errors.push(`${prefix}: local evidence image does not exist`);
    }
    if (buffer) {
      const metadata = await sharp(buffer).metadata();
      const hash = createHash("sha256").update(buffer).digest("hex");
      if (hash !== candidate.imageEvidence?.sha256) {
        errors.push(`${prefix}: local SHA-256 differs from manifest`);
      }
      if (
        metadata.width !== candidate.imageEvidence?.width ||
        metadata.height !== candidate.imageEvidence?.height ||
        metadata.format !== candidate.imageEvidence?.format ||
        Math.max(metadata.width ?? 0, metadata.height ?? 0) !==
          candidate.imageEvidence?.longestEdge
      ) {
        errors.push(`${prefix}: local image dimensions/format differ from manifest`);
      }
    }

    const rights = candidate.rightsEvidence;
    if (
      !rights?.url ||
      !rights?.exactQuote ||
      !allowedRightsScopes.has(rights?.commercialCatalogReuseScope)
    ) {
      errors.push(`${prefix}: commercial rights scope is missing or unsupported`);
    }

    const procurement = candidate.procurementEvidence;
    const currentPurchaseProof =
      typeof procurement?.purchaseUrl === "string" &&
      /^https:\/\//.test(procurement.purchaseUrl) &&
      procurement.httpStatus === 200 &&
      procurement.availabilityStatus === "in_stock" &&
      Number.isInteger(procurement.unitPrice?.amountMinor) &&
      procurement.unitPrice.amountMinor > 0 &&
      /^[A-Z]{3}$/.test(procurement.unitPrice?.currency ?? "") &&
      Boolean(procurement.observedAt);
    if (
      !currentPurchaseProof &&
      !candidate.rejectionReasons?.includes(
        "current-procurement-evidence-incomplete",
      )
    ) {
      errors.push(
        `${prefix}: missing current purchase URL/status/stock/price without explicit rejection`,
      );
    }

    const visualConsistent =
      visual &&
      visual.imageSha256 === candidate.imageEvidence?.sha256 &&
      visual.category === candidate.category &&
      visual.sku === candidate.modelOrSku &&
      Boolean(visual.observation) &&
      Boolean(visual.reviewedAt) &&
      Boolean(visual.reviewer);
    if (!visualConsistent) {
      errors.push(`${prefix}: visual decision is missing or inconsistent`);
    }
    if (candidate.decision === "accepted") {
      if (
        candidate.imageEvidence.longestEdge < 1600 ||
        visual?.visualDecision !== "accepted" ||
        visual?.cameraOrigin !== "verified-photograph" ||
        !currentPurchaseProof ||
        candidate.rejectionReasons?.length
      ) {
        errors.push(`${prefix}: accepted candidate fails one or more hard gates`);
      }
    } else if (visual?.visualDecision === "accepted") {
      errors.push(`${prefix}: rejected candidate conflicts with accepted visual decision`);
    }
  }

  const acceptedHashes = new Map();
  for (const candidate of accepted) {
    const rows = acceptedHashes.get(candidate.imageEvidence.sha256) ?? [];
    rows.push(candidate);
    acceptedHashes.set(candidate.imageEvidence.sha256, rows);
  }
  for (const [hash, rows] of acceptedHashes) {
    if (new Set(rows.map((row) => row.modelOrSku)).size > 1) {
      errors.push(`accepted image ${hash} is reused across distinct SKUs`);
    }
  }

  const computedGate =
    accepted.length >= 101 &&
    categories.every(
      (category) =>
        accepted.filter((candidate) => candidate.category === category).length >=
        20,
    );
  if (
    acceptedDoc.gatePassed !== computedGate ||
    candidatesDoc.catalogReady !== computedGate
  ) {
    errors.push("recorded import gate does not match computed gate");
  }
  if (!computedGate && candidatesDoc.status !== "BLOCKED") {
    errors.push("failed import gate is not recorded as BLOCKED");
  }

  const result = {
    valid: errors.length === 0,
    errors,
    sourceCount: sourcesDoc.sources?.length ?? 0,
    candidateCount: candidates.length,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    importGatePassed: computedGate,
  };
  console.log(JSON.stringify(result, null, 2));
  if (errors.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
