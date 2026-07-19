// @ts-nocheck -- executable Node audit validator mutation test.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFile,
  cp,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const SOURCE_DIR = path.resolve(
  process.env.OFFICIAL_AUDIT_DIR ??
    path.join(
      ROOT,
      "data",
      "raw",
      "product-catalog",
      "official-audit",
    ),
);
const VALIDATOR = path.join(
  ROOT,
  "scripts",
  "import-official-product-audit-validate.ts",
);

async function loadDocuments() {
  const entries = await Promise.all(
    [
      ["candidates", "candidates.json"],
      ["sources", "source-audit.json"],
      ["accepted", "accepted-manifest.json"],
      ["rejected", "rejected-manifest.json"],
      ["visual", path.join("review", "visual-decisions.json")],
    ].map(async ([key, relativePath]) => [
      key,
      JSON.parse(
        await readFile(path.join(SOURCE_DIR, relativePath), "utf8"),
      ),
    ]),
  );
  return Object.fromEntries(entries);
}

async function writeFixture(root, documents) {
  await mkdir(path.join(root, "review"), { recursive: true });
  await mkdir(path.join(root, "snapshots"), { recursive: true });
  await Promise.all([
    writeFile(
      path.join(root, "candidates.json"),
      JSON.stringify(documents.candidates),
    ),
    writeFile(
      path.join(root, "source-audit.json"),
      JSON.stringify(documents.sources),
    ),
    writeFile(
      path.join(root, "accepted-manifest.json"),
      JSON.stringify(documents.accepted),
    ),
    writeFile(
      path.join(root, "rejected-manifest.json"),
      JSON.stringify(documents.rejected),
    ),
    writeFile(
      path.join(root, "review", "visual-decisions.json"),
      JSON.stringify(documents.visual),
    ),
    ...(documents.snapshotFiles ?? []).map(async (snapshot) => {
      const target = path.join(root, snapshot.localPath);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, snapshot.content);
    }),
  ]);
}

function runValidator(fixtureDir) {
  const command = process.platform === "win32"
    ? (process.env.ComSpec ?? "cmd.exe")
    : "npx";
  const args = process.platform === "win32"
    ? [
      "/d",
      "/s",
      "/c",
      "npx tsx scripts/import-official-product-audit-validate.ts",
    ]
    : ["tsx", VALIDATOR];
  return spawnSync(command, args, {
    cwd: ROOT,
    env: {
      ...process.env,
      OFFICIAL_AUDIT_DIR: fixtureDir,
    },
    encoding: "utf8",
  });
}

function expectRejected(result, expectedText) {
  const expectedTexts = Array.isArray(expectedText)
    ? expectedText
    : [expectedText];
  if (result.error) throw result.error;
  const output = `${result.stdout}\n${result.stderr}`;
  if (result.status === 0) {
    throw new Error(
      `Mutation unexpectedly passed validation; expected ${expectedTexts.join(", ")}`,
    );
  }
  for (const text of expectedTexts) {
    if (!output.includes(text)) {
      throw new Error(
        `Mutation failed for the wrong reason; expected output containing "${text}", got:\n${output}`,
      );
    }
  }
}

function expectAccepted(result) {
  if (result.error) throw result.error;
  const output = `${result.stdout}\n${result.stderr}`;
  if (result.status !== 0) {
    throw new Error(`Valid fixture was rejected:\n${output}`);
  }
}

async function mutateSubset(
  tempRoot,
  name,
  mutate,
  expectedText,
) {
  const fixtureDir = path.join(tempRoot, name);
  await cp(SOURCE_DIR, fixtureDir, { recursive: true });
  await mutate(fixtureDir);
  expectRejected(runValidator(fixtureDir), expectedText);
}

async function runOpenLicenseSubsetMutations(tempRoot) {
  expectAccepted(runValidator(SOURCE_DIR));

  await mutateSubset(
    tempRoot,
    "import-currency-tampered",
    async (fixtureDir) => {
      const file = path.join(fixtureDir, "import-ready.json");
      const doc = JSON.parse(await readFile(file, "utf8"));
      doc.currency = "GBP";
      await writeFile(file, JSON.stringify(doc));
    },
    "import-ready currency must be USD",
  );
  await mutateSubset(
    tempRoot,
    "import-sku-tampered",
    async (fixtureDir) => {
      const file = path.join(fixtureDir, "import-ready.json");
      const doc = JSON.parse(await readFile(file, "utf8"));
      doc.products[0].variants[0].sku = "FORGED-SKU";
      await writeFile(file, JSON.stringify(doc));
    },
    "import-ready product does not map to its accepted candidate",
  );
  await mutateSubset(
    tempRoot,
    "import-price-stock-tampered",
    async (fixtureDir) => {
      const file = path.join(fixtureDir, "import-ready.json");
      const doc = JSON.parse(await readFile(file, "utf8"));
      doc.products[0].variants[0].priceMinor = 15000;
      doc.products[0].variants[0].stock = 9;
      await writeFile(file, JSON.stringify(doc));
    },
    "import-ready variant price/stock is outside formal import bounds",
  );
  await mutateSubset(
    tempRoot,
    "attribution-tampered",
    async (fixtureDir) => {
      const file = path.join(fixtureDir, "attributions.json");
      const doc = JSON.parse(await readFile(file, "utf8"));
      delete doc.attributions[0].author;
      doc.attributions[0].sourcePage =
        "https://forged.invalid/not-the-commons-page";
      await writeFile(file, JSON.stringify(doc));
    },
    "attribution manifest does not map to accepted candidate rights",
  );
  await mutateSubset(
    tempRoot,
    "raw-response-tampered",
    async (fixtureDir) => {
      const sourcesFile = path.join(fixtureDir, "source-audit.json");
      const sources = JSON.parse(await readFile(sourcesFile, "utf8"));
      const raw = sources.sources[0].evidenceSnapshots.find(
        (snapshot) => snapshot.kind === "raw-rights",
      );
      const file = path.join(fixtureDir, raw.localPath);
      const doc = JSON.parse(await readFile(file, "utf8"));
      doc.body = doc.body.replace(/Creative Commons/gi, "Forged License");
      await writeFile(file, JSON.stringify(doc));
    },
    "raw HTTP evidence snapshot is invalid or tampered",
  );
  await mutateSubset(
    tempRoot,
    "image-longest-edge-1199",
    async (fixtureDir) => {
      const file = path.join(fixtureDir, "accepted-manifest.json");
      const doc = JSON.parse(await readFile(file, "utf8"));
      doc.candidates[0].imageEvidence.longestEdge = 1199;
      await writeFile(file, JSON.stringify(doc));
    },
    "accepted manifest candidate fails one or more hard gates",
  );

  console.log(
    JSON.stringify(
      {
        passed: true,
        sourceDir: SOURCE_DIR,
        mutations: [
          "import-ready currency changed from USD",
          "import-ready SKU detached from accepted candidate",
          "formal price and stock bounds violated",
          "attribution author/source mapping tampered",
          "raw HTTP evidence body tampered",
          "1199px longest edge rejected",
        ],
      },
      null,
      2,
    ),
  );
}

function markAccepted(documents, base, overrides = {}) {
  const accepted = {
    ...structuredClone(base),
    ...overrides,
    decision: "accepted",
    rejectionReasons: [],
  };
  documents.candidates.candidates = documents.candidates.candidates.filter(
    (candidate) => candidate.auditId !== accepted.auditId,
  );
  documents.candidates.candidates.push(accepted);
  documents.rejected.candidates = documents.rejected.candidates.filter(
    (candidate) => candidate.auditId !== accepted.auditId,
  );
  documents.accepted.candidates.push(accepted);
  documents.visual.decisions = documents.visual.decisions.filter(
    (decision) => decision.auditId !== accepted.auditId,
  );
  documents.visual.decisions.push({
    auditId: accepted.auditId,
    sku: accepted.modelOrSku,
    category: accepted.category,
    imageSha256: accepted.imageEvidence.sha256,
    visualDecision: "accepted",
    cameraOrigin: "verified-photograph",
    composition: "accepted",
    observation: "Mutation fixture: otherwise fully accepted product.",
    reviewedAt: accepted.imageEvidence.capturedAt,
    reviewer: "mutation-test",
  });
  return accepted;
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function bindAcceptedEvidence(documents, candidate) {
  candidate.rightsEvidence.httpStatus = 200;
  const rightsResponse = {
    url: candidate.rightsEvidence.url,
    capturedAt: candidate.rightsEvidence.capturedAt,
    httpStatus: 200,
    body: `Official rights response: ${candidate.rightsEvidence.exactQuote}`,
  };
  rightsResponse.bodySha256 = sha256(rightsResponse.body);
  const procurementResponse = {
    url: candidate.procurementEvidence.purchaseUrl,
    capturedAt: candidate.procurementEvidence.observedAt,
    httpStatus: candidate.procurementEvidence.httpStatus,
    body:
      `SKU ${candidate.modelOrSku}; ` +
      `price ${candidate.procurementEvidence.unitPrice.amountMinor}; ` +
      `availability ${candidate.procurementEvidence.availabilityStatus}`,
  };
  procurementResponse.bodySha256 = sha256(procurementResponse.body);
  const rightsContent = JSON.stringify(rightsResponse);
  const procurementContent = JSON.stringify(procurementResponse);
  const sourceAuditId = `fixture-source-${candidate.auditId}`;
  const rightsSnapshotId = `rights-${candidate.auditId}`;
  const procurementSnapshotId = `procurement-${candidate.auditId}`;
  const visualSnapshotId = `visual-${candidate.auditId}`;
  const rightsPath = `snapshots/${rightsSnapshotId}.json`;
  const procurementPath = `snapshots/${procurementSnapshotId}.json`;

  documents.sources.sources.push({
    id: sourceAuditId,
    supplier: candidate.supplier,
    categories: [candidate.category],
    rightsUrl: candidate.rightsEvidence.url,
    rightsQuote: candidate.rightsEvidence.exactQuote,
    auditedAt: candidate.rightsEvidence.capturedAt,
    evidenceSnapshots: [
      {
        id: rightsSnapshotId,
        kind: "rights",
        localPath: rightsPath,
        sha256: sha256(rightsContent),
        url: rightsResponse.url,
        capturedAt: rightsResponse.capturedAt,
        httpStatus: rightsResponse.httpStatus,
      },
      {
        id: procurementSnapshotId,
        kind: "procurement",
        localPath: procurementPath,
        sha256: sha256(procurementContent),
        url: procurementResponse.url,
        capturedAt: procurementResponse.capturedAt,
        httpStatus: procurementResponse.httpStatus,
      },
      {
        id: visualSnapshotId,
        kind: "visual",
        localPath: candidate.localEvidenceImage,
        sha256: candidate.imageEvidence.sha256,
        url: candidate.imageEvidence.sourceUrl,
        capturedAt: candidate.imageEvidence.capturedAt,
      },
    ],
  });
  candidate.evidenceBindings = {
    sourceAuditId,
    rightsSnapshotId,
    procurementSnapshotId,
    visualSnapshotId,
    visualImageSha256: candidate.imageEvidence.sha256,
  };
  documents.snapshotFiles ??= [];
  documents.snapshotFiles.push(
    { localPath: rightsPath, content: rightsContent },
    { localPath: procurementPath, content: procurementContent },
  );
}

async function main() {
  const tempRoot = await mkdtemp(
    path.join(os.tmpdir(), "common-chord-audit-mutations-"),
  );
  try {
    if (process.env.OFFICIAL_AUDIT_DIR) {
      await runOpenLicenseSubsetMutations(tempRoot);
      return;
    }
    const moved = await loadDocuments();
    const movedCandidate = moved.rejected.candidates.shift();
    moved.accepted.candidates.push(movedCandidate);
    const movedDir = path.join(tempRoot, "rejected-moved-to-accepted");
    await writeFixture(movedDir, moved);
    expectRejected(
      runValidator(movedDir),
      "accepted manifest entry must have decision=accepted",
    );

    const duplicate = await loadDocuments();
    const base = duplicate.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    if (!base) throw new Error("No eligible fixture base candidate found");

    const acceptedBase = structuredClone(base);
    acceptedBase.decision = "accepted";
    acceptedBase.rejectionReasons = [];
    const acceptedClone = structuredClone(acceptedBase);
    acceptedClone.auditId = `${acceptedBase.auditId}-duplicate`;
    duplicate.candidates.candidates = duplicate.candidates.candidates.filter(
      (candidate) => candidate.auditId !== acceptedBase.auditId,
    );
    duplicate.candidates.candidates.push(acceptedBase, acceptedClone);
    duplicate.rejected.candidates = duplicate.rejected.candidates.filter(
      (candidate) => candidate.auditId !== acceptedBase.auditId,
    );
    duplicate.accepted.candidates.push(acceptedBase, acceptedClone);
    duplicate.visual.decisions = duplicate.visual.decisions.filter(
      (decision) => decision.auditId !== acceptedBase.auditId,
    );
    const acceptedVisual = {
      ...duplicate.visual.decisions[0],
      auditId: acceptedBase.auditId,
      sku: acceptedBase.modelOrSku,
      category: acceptedBase.category,
      imageSha256: acceptedBase.imageEvidence.sha256,
      visualDecision: "accepted",
      cameraOrigin: "verified-photograph",
      observation: "Mutation fixture: otherwise fully accepted product.",
    };
    duplicate.visual.decisions.push(acceptedVisual, {
      ...acceptedVisual,
      auditId: acceptedClone.auditId,
    });
    bindAcceptedEvidence(duplicate, acceptedBase);
    bindAcceptedEvidence(duplicate, acceptedClone);
    const duplicateDir = path.join(tempRoot, "duplicate-product");
    await writeFixture(duplicateDir, duplicate);
    expectRejected(
      runValidator(duplicateDir),
      [
        "duplicate accepted normalized brand+model/SKU",
        "duplicate accepted SKU",
        "duplicate accepted image hash",
      ],
    );

    const forged = await loadDocuments();
    const forgedBase = forged.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    const forgedAccepted = markAccepted(forged, forgedBase);
    bindAcceptedEvidence(forged, forgedAccepted);
    forgedAccepted.rightsEvidence.url = "https://forged.invalid/rights";
    forgedAccepted.rightsEvidence.exactQuote =
      "Fabricated commercial reuse grant.";
    forgedAccepted.procurementEvidence.purchaseUrl =
      "https://forged.invalid/product";
    forgedAccepted.procurementEvidence.observedAt =
      "2026-07-19T00:00:00.000Z";
    const forgedDir = path.join(tempRoot, "forged-response-metadata");
    await writeFixture(forgedDir, forged);
    expectRejected(
      runValidator(forgedDir),
      "accepted evidence is not bound to source-audit response snapshots",
    );

    const supplierTampered = await loadDocuments();
    const supplierBase = supplierTampered.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    const supplierAccepted = markAccepted(
      supplierTampered,
      supplierBase,
    );
    bindAcceptedEvidence(supplierTampered, supplierAccepted);
    supplierAccepted.supplier = "伪造供应商";
    const supplierTamperedDir = path.join(
      tempRoot,
      "supplier-binding-tampered",
    );
    await writeFixture(supplierTamperedDir, supplierTampered);
    expectRejected(
      runValidator(supplierTamperedDir),
      "accepted supplier does not match bound source-audit supplier",
    );

    const invalidIdentifiers = await loadDocuments();
    const invalidIdentifierBase =
      invalidIdentifiers.rejected.candidates.find(
        (candidate) =>
          candidate.auditId.startsWith("jade-") &&
          candidate.imageEvidence.longestEdge >= 1600 &&
          candidate.procurementEvidence.proofLevel ===
            "current-price-and-stock",
      );
    const invalidIdentifierAccepted = markAccepted(
      invalidIdentifiers,
      invalidIdentifierBase,
    );
    bindAcceptedEvidence(
      invalidIdentifiers,
      invalidIdentifierAccepted,
    );
    const invalidIdentifierSource = invalidIdentifiers.sources.sources.find(
      (source) =>
        source.id ===
          invalidIdentifierAccepted.evidenceBindings.sourceAuditId,
    );
    invalidIdentifierSource.id = "";
    invalidIdentifierSource.supplier = "...";
    delete invalidIdentifierSource.evidenceSnapshots[0].id;
    invalidIdentifierSource.evidenceSnapshots[1].id = "";
    invalidIdentifierSource.evidenceSnapshots[2].id = 42;
    invalidIdentifiers.sources.sources.push(
      { supplier: "", categories: [] },
      { id: 42, supplier: "valid", categories: [] },
    );
    invalidIdentifierAccepted.supplier = "---";
    invalidIdentifierAccepted.evidenceBindings.sourceAuditId = "---";
    delete invalidIdentifierAccepted.evidenceBindings.rightsSnapshotId;
    invalidIdentifierAccepted.evidenceBindings.procurementSnapshotId = "";
    invalidIdentifierAccepted.evidenceBindings.visualSnapshotId = 42;
    const invalidIdentifiersDir = path.join(
      tempRoot,
      "invalid-identifiers",
    );
    await writeFixture(invalidIdentifiersDir, invalidIdentifiers);
    expectRejected(
      runValidator(invalidIdentifiersDir),
      [
        "source-audit contains missing/empty/non-string source id",
        "source-audit contains missing/empty/non-string snapshot id",
        "accepted candidate contains missing/empty/non-string evidence binding id",
        "source and candidate supplier must normalize to non-empty values",
      ],
    );

    const duplicateSource = await loadDocuments();
    const duplicateSourceBase = duplicateSource.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    const duplicateSourceAccepted = markAccepted(
      duplicateSource,
      duplicateSourceBase,
    );
    bindAcceptedEvidence(duplicateSource, duplicateSourceAccepted);
    const boundSource = duplicateSource.sources.sources.find(
      (source) =>
        source.id === duplicateSourceAccepted.evidenceBindings.sourceAuditId,
    );
    duplicateSource.sources.sources.push(structuredClone(boundSource));
    const duplicateSourceDir = path.join(tempRoot, "duplicate-source-id");
    await writeFixture(duplicateSourceDir, duplicateSource);
    expectRejected(
      runValidator(duplicateSourceDir),
      "source-audit contains duplicate source id",
    );

    const duplicateSnapshot = await loadDocuments();
    const duplicateSnapshotBase = duplicateSnapshot.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    const duplicateSnapshotAccepted = markAccepted(
      duplicateSnapshot,
      duplicateSnapshotBase,
    );
    bindAcceptedEvidence(duplicateSnapshot, duplicateSnapshotAccepted);
    const snapshotSource = duplicateSnapshot.sources.sources.find(
      (source) =>
        source.id === duplicateSnapshotAccepted.evidenceBindings.sourceAuditId,
    );
    snapshotSource.evidenceSnapshots.push(
      structuredClone(snapshotSource.evidenceSnapshots[0]),
    );
    const duplicateSnapshotDir = path.join(
      tempRoot,
      "duplicate-snapshot-id",
    );
    await writeFixture(duplicateSnapshotDir, duplicateSnapshot);
    expectRejected(
      runValidator(duplicateSnapshotDir),
      "source-audit contains duplicate snapshot id",
    );

    const replaced = await loadDocuments();
    const replacementBases = replaced.rejected.candidates.filter(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    ).slice(0, 2);
    const replacedAccepted = markAccepted(replaced, replacementBases[0]);
    const originalImage = path.resolve(
      ROOT,
      replacedAccepted.localEvidenceImage,
    );
    const replacedDir = path.join(tempRoot, "replaced-local-image");
    const fixtureImage = path.join(replacedDir, "media", "product-image.jpg");
    replacedAccepted.localEvidenceImage = fixtureImage;
    bindAcceptedEvidence(replaced, replacedAccepted);
    await mkdir(path.dirname(fixtureImage), { recursive: true });
    await copyFile(originalImage, fixtureImage);
    await writeFixture(replacedDir, replaced);
    expectAccepted(runValidator(replacedDir));
    await copyFile(
      path.resolve(ROOT, replacementBases[1].localEvidenceImage),
      fixtureImage,
    );
    expectRejected(
      runValidator(replacedDir),
      "local SHA-256 differs from manifest",
    );

    const crossBrand = await loadDocuments();
    const distinctBases = crossBrand.rejected.candidates.filter(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    ).slice(0, 2);
    if (distinctBases.length !== 2) {
      throw new Error("Two cross-brand fixture candidates are required");
    }
    const crossBrandA = markAccepted(crossBrand, distinctBases[0], {
      brand: "品牌甲",
      supplier: "供应商甲",
      modelOrSku: "共通-一号",
    });
    const crossBrandB = markAccepted(crossBrand, distinctBases[1], {
      brand: "ブランド乙",
      supplier: "供給者乙",
      modelOrSku: "共通-一号",
    });
    bindAcceptedEvidence(crossBrand, crossBrandA);
    bindAcceptedEvidence(crossBrand, crossBrandB);
    const crossBrandDir = path.join(tempRoot, "cross-brand-same-sku");
    await writeFixture(crossBrandDir, crossBrand);
    expectAccepted(runValidator(crossBrandDir));

    console.log(
      JSON.stringify(
        {
          passed: true,
          mutations: [
            "rejected record moved into accepted manifest",
            "same product/image duplicated under a new auditId",
            "forged rights/procurement metadata without response snapshots",
            "candidate supplier changed after source binding",
            "missing/empty/non-string IDs and punctuation-only suppliers",
            "duplicate source-audit source id",
            "duplicate snapshot id within one source",
            "local evidence image replaced after manifest capture",
          ],
          positiveFixtures: [
            "different non-Latin supplier/brands may share a SKU",
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
