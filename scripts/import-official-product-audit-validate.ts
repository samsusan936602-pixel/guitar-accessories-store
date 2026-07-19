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

function normalizeEvidenceText(value) {
  return normalizeIdentity(
    String(value ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&#(?:x([0-9a-f]+)|([0-9]+));/gi, (_, hex, dec) =>
        String.fromCodePoint(Number.parseInt(hex ?? dec, hex ? 16 : 10)))
      .replace(/&(?:nbsp|amp|quot|apos|lt|gt);/gi, " "),
  );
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
  const readOptionalJson = async (file) => {
    try {
      return JSON.parse(await readFile(path.join(DIR, file), "utf8"));
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
  };
  const [importReadyDoc, attributionDoc] = await Promise.all([
    readOptionalJson("import-ready.json"),
    readOptionalJson("attributions.json"),
  ]);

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
    const rawSnapshot = kind.startsWith("raw-");
    const capturedAt = rawSnapshot ? response.fetchedAt : response.capturedAt;
    if (
      typeof response.body !== "string" ||
      createHash("sha256").update(response.body).digest("hex") !==
        response.bodySha256 ||
      response.url !== snapshot.url ||
      capturedAt !== snapshot.capturedAt ||
      response.httpStatus !== snapshot.httpStatus
    ) {
      return false;
    }
    if (rawSnapshot) {
      if (
        response.httpStatus !== 200 ||
        !/^[a-f0-9]{64}$/.test(response.rawBodySha256 ?? "") ||
        !isNonEmptyString(response.captureMethod) ||
        !isNonEmptyString(response.headers?.["content-type"]) ||
        !isNonEmptyString(response.headers?.date) ||
        new Date(response.headers.date).toISOString() !== response.fetchedAt
      ) return false;
    }
    if (kind === "rights" || kind === "raw-rights") {
      const normalizedBody = normalizeEvidenceText(response.body);
      return (
        response.url === candidate.rightsEvidence?.url &&
        capturedAt === candidate.rightsEvidence?.capturedAt &&
        response.httpStatus === candidate.rightsEvidence?.httpStatus &&
        normalizedBody.includes(
          normalizeEvidenceText(candidate.rightsEvidence?.exactQuote),
        ) &&
        source.rightsUrl === candidate.rightsEvidence?.url &&
        source.rightsQuote === candidate.rightsEvidence?.exactQuote &&
        source.auditedAt === capturedAt
      );
    }
    const normalizedBody = normalizeIdentity(response.body);
    const amountMinor = candidate.procurementEvidence?.unitPrice?.amountMinor;
    return (
      response.url === candidate.procurementEvidence?.purchaseUrl &&
      capturedAt === candidate.procurementEvidence?.observedAt &&
      response.httpStatus === candidate.procurementEvidence?.httpStatus &&
      normalizedBody.includes(
        normalizeIdentity(
          candidate.procurementEvidence?.sourceSku ?? candidate.modelOrSku,
        ),
      ) &&
      (
        normalizedBody.includes(normalizeIdentity(String(amountMinor))) ||
        normalizedBody.includes(
          normalizeIdentity((amountMinor / 100).toFixed(2)),
        )
      ) &&
      /instock|instock/.test(normalizedBody)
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
        sourcesDoc.schemaVersion >= 3 ? "raw-rights" : "rights",
      ),
      validateResponseSnapshot(
        candidate,
        source,
        bindings.procurementSnapshotId,
        sourcesDoc.schemaVersion >= 3 ? "raw-procurement" : "procurement",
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
      if (sourcesDoc.schemaVersion >= 3) {
        errors.push("raw HTTP evidence snapshot is invalid or tampered");
      }
    }
    const acceptedHardGatesFail =
      candidate.decision !== "accepted" ||
      candidate.imageEvidence?.longestEdge < 1200 ||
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

  if (sourcesDoc.schemaVersion >= 3) {
    if (importReadyDoc?.currency !== "USD") {
      errors.push("import-ready currency must be USD");
    }
    const importProducts = importReadyDoc?.products ?? [];
    const provenance = importReadyDoc?.provenance ?? [];
    const expectedCategorySlugs = categories.join("\n");
    if (
      (importReadyDoc?.categories ?? []).map((row) => row.slug).join("\n") !==
        expectedCategorySlugs ||
      importProducts.length !== accepted.length ||
      provenance.length !== accepted.length
    ) {
      errors.push("import-ready product does not map to its accepted candidate");
    }
    for (const candidate of accepted) {
      const slug = candidate.auditId.replace(/^open-/, "");
      const product = importProducts.find((row) => row.slug === slug);
      const proof = provenance.find((row) => row.auditId === candidate.auditId);
      const variant = product?.variants?.[0];
      const productShapeValid =
        product &&
        isNonEmptyString(product.name) &&
        isNonEmptyString(product.brand) &&
        categories.includes(product.categorySlug) &&
        isNonEmptyString(product.description) &&
        /^https:\/\//.test(product.imageUrl ?? "") &&
        product.images?.length === 1 &&
        product.images[0] === product.imageUrl &&
        product.status === "DRAFT" &&
        product.variants?.length === 1;
      if (
        !productShapeValid ||
        product.name !== candidate.productName ||
        product.brand !== candidate.brand ||
        product.categorySlug !== candidate.category ||
        product.imageUrl !== candidate.imageEvidence?.sourceUrl ||
        variant?.sku !== candidate.modelOrSku ||
        variant?.name !== candidate.modelOrSku ||
        proof?.importSku !== candidate.modelOrSku ||
        proof?.procurement?.sourceSku !==
          (candidate.procurementEvidence?.sourceSku ?? candidate.modelOrSku) ||
        proof?.procurement?.purchaseUrl !==
          candidate.procurementEvidence?.purchaseUrl ||
        proof?.procurement?.observedAt !==
          candidate.procurementEvidence?.observedAt ||
        proof?.procurement?.availabilityStatus !==
          candidate.procurementEvidence?.availabilityStatus ||
        proof?.procurement?.originalPrice?.amountMinor !==
          candidate.procurementEvidence?.unitPrice?.amountMinor ||
        proof?.procurement?.originalPrice?.currency !==
          candidate.procurementEvidence?.unitPrice?.currency
      ) {
        errors.push("import-ready product does not map to its accepted candidate");
      }
      if (
        !Number.isInteger(variant?.priceMinor) ||
        variant.priceMinor < 799 ||
        variant.priceMinor > 14999 ||
        !Number.isInteger(variant?.stock) ||
        variant.stock < 10 ||
        variant.stock > 200 ||
        proof?.sitePrice?.amountMinor !== variant?.priceMinor ||
        proof?.sitePrice?.currency !== "USD"
      ) {
        errors.push("import-ready variant price/stock is outside formal import bounds");
      }
    }

    const attributions = attributionDoc?.attributions ?? [];
    let attributionValid =
      attributionDoc?.integrationRequired === true &&
      attributionDoc?.integrationNotes?.length > 0 &&
      attributions.length === accepted.length;
    for (const candidate of accepted) {
      const attribution = attributions.find(
        (row) => row.auditId === candidate.auditId,
      );
      attributionValid &&=
        Boolean(attribution) &&
        attribution.imageUrl === candidate.imageEvidence?.sourceUrl &&
        attribution.sourcePage === candidate.rightsEvidence?.url &&
        [
          attribution.author,
          attribution.license,
          attribution.licenseURL,
          attribution.changes,
        ].every(isNonEmptyString) &&
        /^https:\/\//.test(attribution.licenseURL ?? "");
    }
    if (!attributionValid) {
      errors.push("attribution manifest does not map to accepted candidate rights");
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
