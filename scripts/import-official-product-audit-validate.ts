// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const DIR = path.resolve(
  process.env.OFFICIAL_AUDIT_DIR ??
    path.join(
      ROOT,
      "data",
      "raw",
      "product-catalog",
      "official-audit",
    ),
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

function duplicateValues(values) {
  const seen = new Set();
  return values.filter((value) => seen.has(value) || !seen.add(value));
}

function normalizeIdentity(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "");
}

function isInside(root, candidatePath) {
  return candidatePath === root || candidatePath.startsWith(root + path.sep);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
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
  for (const candidate of accepted) {
    if (candidate.decision !== "accepted") {
      errors.push(
        `${candidate.auditId}: accepted manifest entry must have decision=accepted`,
      );
    }
  }
  for (const candidate of rejected) {
    if (candidate.decision !== "rejected") {
      errors.push(
        `${candidate.auditId}: rejected manifest entry must have decision=rejected`,
      );
    }
  }

  const candidateById = new Map(
    candidates.map((candidate) => [candidate.auditId, candidate]),
  );
  const visualById = new Map(
    visuals.map((decision) => [decision.auditId, decision]),
  );
  const invalidSourceIds = (sourcesDoc.sources ?? []).filter(
    (source) => !isNonEmptyString(source.id),
  );
  if (invalidSourceIds.length) {
    errors.push(
      "source-audit contains missing/empty/non-string source id",
    );
  }
  const sourceById = new Map(
    (sourcesDoc.sources ?? [])
      .filter((source) => isNonEmptyString(source.id))
      .map((source) => [source.id, source]),
  );
  const duplicateSourceIds = duplicateValues(
    (sourcesDoc.sources ?? [])
      .map((source) => source.id)
      .filter(isNonEmptyString),
  );
  if (duplicateSourceIds.length) {
    errors.push(
      `source-audit contains duplicate source id: ${
        [...new Set(duplicateSourceIds)].join(", ")
      }`,
    );
  }
  for (const source of sourcesDoc.sources ?? []) {
    const invalidSnapshotIds = (source.evidenceSnapshots ?? []).filter(
      (snapshot) => !isNonEmptyString(snapshot.id),
    );
    if (invalidSnapshotIds.length) {
      errors.push(
        `source-audit contains missing/empty/non-string snapshot id in ${
          isNonEmptyString(source.id) ? source.id : "<invalid-source-id>"
        }`,
      );
    }
    const duplicateSnapshotIds = duplicateValues(
      (source.evidenceSnapshots ?? [])
        .map((snapshot) => snapshot.id)
        .filter(isNonEmptyString),
    );
    if (duplicateSnapshotIds.length) {
      errors.push(
        `source-audit contains duplicate snapshot id in ${source.id}: ${
          [...new Set(duplicateSnapshotIds)].join(", ")
        }`,
      );
    }
  }

  async function validateResponseSnapshot(
    candidate,
    source,
    snapshotId,
    kind,
  ) {
    const snapshot = source.evidenceSnapshots?.find(
      (entry) => entry.id === snapshotId && entry.kind === kind,
    );
    if (!snapshot?.localPath || !snapshot?.sha256) return false;
    const snapshotPath = path.resolve(DIR, snapshot.localPath);
    if (!isInside(DIR, snapshotPath)) return false;
    let buffer;
    try {
      buffer = await readFile(snapshotPath);
    } catch {
      return false;
    }
    if (createHash("sha256").update(buffer).digest("hex") !== snapshot.sha256) {
      return false;
    }
    let response;
    try {
      response = JSON.parse(buffer.toString("utf8"));
    } catch {
      return false;
    }
    try {
      if (new URL(response.url).protocol !== "https:") return false;
    } catch {
      return false;
    }
    if (
      typeof response.body !== "string" ||
      createHash("sha256").update(response.body).digest("hex") !==
        response.bodySha256 ||
      response.url !== snapshot.url ||
      response.capturedAt !== snapshot.capturedAt ||
      response.httpStatus !== snapshot.httpStatus
    ) {
      return false;
    }
    if (kind === "rights") {
      return (
        response.url === candidate.rightsEvidence?.url &&
        response.capturedAt === candidate.rightsEvidence?.capturedAt &&
        response.httpStatus === candidate.rightsEvidence?.httpStatus &&
        response.body.includes(candidate.rightsEvidence?.exactQuote ?? "") &&
        source.rightsUrl === candidate.rightsEvidence?.url &&
        source.rightsQuote === candidate.rightsEvidence?.exactQuote &&
        source.auditedAt === response.capturedAt
      );
    }
    return (
      response.url === candidate.procurementEvidence?.purchaseUrl &&
      response.capturedAt === candidate.procurementEvidence?.observedAt &&
      response.httpStatus === candidate.procurementEvidence?.httpStatus &&
      response.body.includes(candidate.modelOrSku) &&
      response.body.includes(
        String(candidate.procurementEvidence?.unitPrice?.amountMinor ?? ""),
      ) &&
      response.body.includes(
        candidate.procurementEvidence?.availabilityStatus ?? "",
      )
    );
  }

  async function acceptedEvidenceIsBound(candidate) {
    const bindings = candidate.evidenceBindings;
    const source = sourceById.get(bindings?.sourceAuditId);
    const visualSnapshot = source?.evidenceSnapshots?.find(
      (entry) =>
        entry.id === bindings?.visualSnapshotId &&
        entry.kind === "visual",
    );
    if (
      !source ||
      !source.categories?.includes(candidate.category) ||
      normalizeIdentity(source.supplier) !==
        normalizeIdentity(candidate.supplier) ||
      bindings?.visualImageSha256 !== candidate.imageEvidence?.sha256 ||
      visualSnapshot?.sha256 !== candidate.imageEvidence?.sha256 ||
      visualSnapshot?.url !== candidate.imageEvidence?.sourceUrl ||
      visualSnapshot?.capturedAt !== candidate.imageEvidence?.capturedAt ||
      visualSnapshot?.localPath !== candidate.localEvidenceImage
    ) {
      return false;
    }
    const [rightsValid, procurementValid] = await Promise.all([
      validateResponseSnapshot(
        candidate,
        source,
        bindings.rightsSnapshotId,
        "rights",
      ),
      validateResponseSnapshot(
        candidate,
        source,
        bindings.procurementSnapshotId,
        "procurement",
      ),
    ]);
    return rightsValid && procurementValid;
  }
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
    if (
      candidate.decision === "rejected" &&
      visual?.visualDecision === "accepted"
    ) {
      errors.push(`${prefix}: rejected candidate conflicts with accepted visual decision`);
    }
  }

  const acceptedBrandModels = new Map();
  const acceptedSkus = new Map();
  const acceptedHashes = new Map();
  const hardGateEligibleAccepted = [];
  for (const candidate of accepted) {
    const visual = visualById.get(candidate.auditId);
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
    const bindingIds = [
      candidate.evidenceBindings?.sourceAuditId,
      candidate.evidenceBindings?.rightsSnapshotId,
      candidate.evidenceBindings?.procurementSnapshotId,
      candidate.evidenceBindings?.visualSnapshotId,
    ];
    if (bindingIds.some((id) => !isNonEmptyString(id))) {
      errors.push(
        `${candidate.auditId}: accepted candidate contains missing/empty/non-string evidence binding id`,
      );
    }
    const boundSource = isNonEmptyString(
        candidate.evidenceBindings?.sourceAuditId,
      )
      ? sourceById.get(candidate.evidenceBindings.sourceAuditId)
      : undefined;
    const normalizedSourceSupplier = normalizeIdentity(
      boundSource?.supplier,
    );
    const normalizedCandidateSupplier = normalizeIdentity(
      candidate.supplier,
    );
    if (!normalizedSourceSupplier || !normalizedCandidateSupplier) {
      errors.push(
        `${candidate.auditId}: source and candidate supplier must normalize to non-empty values`,
      );
    }
    const supplierMatches =
      boundSource &&
      Boolean(normalizedSourceSupplier) &&
      Boolean(normalizedCandidateSupplier) &&
      normalizedSourceSupplier === normalizedCandidateSupplier;
    if (!supplierMatches) {
      errors.push(
        `${candidate.auditId}: accepted supplier does not match bound source-audit supplier`,
      );
    }
    const evidenceBound = supplierMatches &&
      await acceptedEvidenceIsBound(candidate);
    if (!evidenceBound) {
      errors.push(
        `${candidate.auditId}: accepted evidence is not bound to source-audit response snapshots`,
      );
    }
    const acceptedHardGatesFail =
      candidate.decision !== "accepted" ||
      candidate.imageEvidence?.longestEdge < 1600 ||
      visual?.visualDecision !== "accepted" ||
      visual?.cameraOrigin !== "verified-photograph" ||
      !currentPurchaseProof ||
      !evidenceBound ||
      candidate.rejectionReasons?.length;
    if (acceptedHardGatesFail) {
      errors.push(
        `${candidate.auditId}: accepted manifest candidate fails one or more hard gates`,
      );
    } else {
      hardGateEligibleAccepted.push(candidate);
    }

    const ownerKey =
      `${normalizeIdentity(candidate.supplier)}::${normalizeIdentity(candidate.brand)}`;
    const brandModelKey =
      `${normalizeIdentity(candidate.brand)}::${normalizeIdentity(candidate.modelOrSku)}`;
    const skuKey =
      `${ownerKey}::${normalizeIdentity(candidate.modelOrSku)}`;
    const hashKey = candidate.imageEvidence?.sha256;
    for (const [map, key] of [
      [acceptedBrandModels, brandModelKey],
      [acceptedSkus, skuKey],
      [acceptedHashes, hashKey],
    ]) {
      const rows = map.get(key) ?? [];
      rows.push(candidate);
      map.set(key, rows);
    }
  }

  for (const [key, rows] of acceptedBrandModels) {
    if (rows.length > 1) {
      errors.push(
        `duplicate accepted normalized brand+model/SKU ${key}: ${
          rows.map((row) => row.auditId).join(", ")
        }`,
      );
    }
  }
  for (const [sku, rows] of acceptedSkus) {
    if (rows.length > 1) {
      errors.push(
        `duplicate accepted SKU ${sku}: ${
          rows.map((row) => row.auditId).join(", ")
        }`,
      );
    }
  }
  for (const [hash, rows] of acceptedHashes) {
    if (rows.length > 1) {
      errors.push(
        `duplicate accepted image hash ${hash}: ${
          rows.map((row) => row.auditId).join(", ")
        }`,
      );
    }
  }

  const seenBrandModels = new Set();
  const seenSkus = new Set();
  const seenHashes = new Set();
  const uniqueAccepted = hardGateEligibleAccepted.filter((candidate) => {
    const ownerKey =
      `${normalizeIdentity(candidate.supplier)}::${normalizeIdentity(candidate.brand)}`;
    const brandModelKey =
      `${normalizeIdentity(candidate.brand)}::${normalizeIdentity(candidate.modelOrSku)}`;
    const skuKey =
      `${ownerKey}::${normalizeIdentity(candidate.modelOrSku)}`;
    const hashKey = candidate.imageEvidence?.sha256;
    if (
      seenBrandModels.has(brandModelKey) ||
      seenSkus.has(skuKey) ||
      seenHashes.has(hashKey)
    ) {
      return false;
    }
    seenBrandModels.add(brandModelKey);
    seenSkus.add(skuKey);
    seenHashes.add(hashKey);
    return true;
  });
  const quotaGate =
    uniqueAccepted.length >= 101 &&
    categories.every(
      (category) =>
        uniqueAccepted.filter((candidate) => candidate.category === category).length >=
        20,
    );
  const computedGate = errors.length === 0 && quotaGate;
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
    uniqueAcceptedProductCount: uniqueAccepted.length,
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
