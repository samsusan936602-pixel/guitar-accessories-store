/**
 * Validate the frozen Commons ecommerce-image source-set audit.
 *
 * This validator performs no network requests and writes no image binaries.
 * The acquisition implementation was removed after the audit was frozen; its
 * discovery evidence remains in the review manifest and five contact sheets.
 *
 * Usage: node scripts/import-open-product-catalog.ts validate
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

type CategorySlug =
  | "guitar-strings"
  | "picks"
  | "capos"
  | "metronomes"
  | "cases-storage";

type DiscoveryEntry = {
  candidateId: string;
  landingUrl: string;
  sourceTitle: string;
  sheetSequence: number;
  reviewImageBasis: string;
  qualificationStatus: string;
  categoryMatch: string;
  metadataGate: string;
  photoAuthenticity: string;
  removedFromRetainedDiscovery?: boolean;
  removalReason?: string;
  duplicateOf?: string;
};

type ManifestSheet = {
  categorySlug: string;
  candidateCount: number;
  contactSheet: string;
  candidates: DiscoveryEntry[];
  reviewOnly: boolean;
  qualificationStatus: string;
};

type ReviewManifest = {
  poolType: string;
  candidateQualificationPerformed: boolean;
  discoveryEntryCount: number;
  retainedUniqueDiscoveryCount: number;
  removedDuplicateCount: number;
  decisionsFile: string;
  visualReview?: {
    scope?: string;
    reviewer?: string;
    reviewedAt?: string;
    decisionCount?: number;
    decisions?: unknown;
    itemByItemQualificationPerformed?: boolean;
  };
  sheets: ManifestSheet[];
};

type VisualDecision = {
  categorySlug: string;
  decision: string;
  sheetPath: string;
  sheetSha256: string;
  sheetWidth: number;
  sheetHeight: number;
  observation: string;
  representativeIds: string[];
  reasonCodes: string[];
};

type VisualDecisions = {
  reviewedAt: string;
  reviewScope: string;
  reviewer: string;
  decisions: VisualDecision[];
};

type SourceAudit = {
  status?: string;
  sources?: Array<{ itemLevelLicenseEvidence?: string }>;
  reproducibility?: {
    command?: string;
    validationCommand?: string;
    supportedCommands?: string[];
    validatorWritesImageBinaries?: boolean;
    committedReviewContactSheets?: number;
    storesImageBinaries?: unknown;
  };
  acceptedCounts?: Record<string, number>;
  selectedCounts?: Record<string, number>;
  discoveryCounts?: {
    rawContactSheetEntries?: number;
    retainedUniqueEntries?: number;
    byCategory?: Record<string, number>;
  };
  discoverySourceDistribution?: Record<string, number>;
  discoveryLicenseDistribution?: unknown;
  discoveryLicenseScreening?: string;
  visualReview?: {
    sheetDecisionCount?: number;
    acceptedForNormalization?: number;
    contactSheets?: string[];
  };
  candidateQualification?: {
    performed?: boolean;
    P31OrAuthenticityClaimsPromotedToCandidateEvidence?: boolean;
  };
};

const ROOT = resolve(import.meta.dirname, "..");
const CATALOG_DIR = resolve(ROOT, "data", "raw", "product-catalog");
const CANDIDATES_PATH = resolve(CATALOG_DIR, "candidates.json");
const AUDIT_PATH = resolve(CATALOG_DIR, "source-audit.json");
const REVIEW_DIR = resolve(CATALOG_DIR, "review");
const MANIFEST_PATH = resolve(REVIEW_DIR, "review-manifest.json");
const DECISIONS_PATH = resolve(REVIEW_DIR, "visual-decisions.json");
const VALIDATE_COMMAND = "node scripts/import-open-product-catalog.ts validate";

const categories: CategorySlug[] = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];
const categorySet = new Set<string>(categories);

const sheetByCategory: Record<CategorySlug, string> = {
  "guitar-strings": "review/guitar-strings-contact-sheet.jpg",
  picks: "review/picks-contact-sheet.jpg",
  capos: "review/capos-contact-sheet.jpg",
  metronomes: "review/metronomes-contact-sheet.jpg",
  "cases-storage": "review/cases-storage-contact-sheet.jpg",
};

async function readJson<T>(path: string): Promise<T> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to read JSON evidence ${path}: ${detail}`, { cause: error });
  }
}

function objectsEqual(
  left: Record<string, number> | undefined,
  right: Record<string, number>,
): boolean {
  return categories.every((category) => left?.[category] === right[category]) &&
    Object.keys(left ?? {}).length === categories.length;
}

async function validate(): Promise<void> {
  const errors: string[] = [];
  const candidates = await readJson<unknown[]>(CANDIDATES_PATH);
  const audit = await readJson<SourceAudit>(AUDIT_PATH);
  const manifest = await readJson<ReviewManifest>(MANIFEST_PATH);
  const decisions = await readJson<VisualDecisions>(DECISIONS_PATH);

  if (!Array.isArray(candidates) || candidates.length !== 0) {
    errors.push(`candidates must be an empty array, found ${candidates.length}`);
  }

  if (
    audit.reproducibility?.command !== VALIDATE_COMMAND ||
    audit.reproducibility?.validationCommand !== VALIDATE_COMMAND ||
    audit.reproducibility?.supportedCommands?.length !== 1 ||
    audit.reproducibility.supportedCommands[0] !== VALIDATE_COMMAND ||
    audit.reproducibility.validatorWritesImageBinaries !== false ||
    audit.reproducibility.committedReviewContactSheets !== 5 ||
    "storesImageBinaries" in (audit.reproducibility ?? {})
  ) {
    errors.push("source audit reproducibility declaration is invalid");
  }
  const serializedAudit = JSON.stringify(audit);
  for (const claim of [
    "Each candidate records",
    "candidate records the embedded",
    "node scripts/import-open-product-catalog.ts acquire",
    "finalize-source-set-audit",
  ]) {
    if (serializedAudit.includes(claim)) errors.push(`source audit contains stale claim: ${claim}`);
  }
  const licenseEvidenceStatement = audit.sources?.[0]?.itemLevelLicenseEvidence ?? "";
  if (
    !licenseEvidenceStatement.includes("unqualified discovery indexes") ||
    !licenseEvidenceStatement.includes("not individually authenticated") ||
    !licenseEvidenceStatement.includes("candidate evidence") ||
    "discoveryLicenseDistribution" in audit ||
    !audit.discoveryLicenseScreening?.includes("not retained as frozen candidate evidence")
  ) {
    errors.push("source audit overstates frozen item-level license evidence");
  }

  if (!Array.isArray(manifest.sheets) || manifest.sheets.length !== categories.length) {
    errors.push("manifest must contain five sheets");
  }
  if (
    manifest.poolType !== "metadata-discovery-only" ||
    manifest.candidateQualificationPerformed !== false ||
    manifest.decisionsFile !== "review/visual-decisions.json"
  ) {
    errors.push("manifest must be frozen as discovery-only with an external decisions file");
  }
  if (
    manifest.visualReview?.decisions !== undefined ||
    manifest.visualReview?.scope !== decisions.reviewScope ||
    manifest.visualReview?.reviewer !== decisions.reviewer ||
    manifest.visualReview?.reviewedAt !== decisions.reviewedAt ||
    manifest.visualReview?.decisionCount !== decisions.decisions?.length ||
    manifest.visualReview?.itemByItemQualificationPerformed !== false
  ) {
    errors.push("manifest visual-review metadata does not match the external decisions file");
  }

  const sheetsByCategory = new Map<CategorySlug, ManifestSheet>();
  const allIds = new Set<string>();
  const retainedLandingUrls = new Set<string>();
  const entries: DiscoveryEntry[] = [];
  const retainedCounts = Object.fromEntries(
    categories.map((category) => [category, 0]),
  ) as Record<CategorySlug, number>;

  for (const sheet of manifest.sheets ?? []) {
    if (!categorySet.has(sheet.categorySlug)) {
      errors.push(`manifest has unsupported category ${sheet.categorySlug}`);
      continue;
    }
    const category = sheet.categorySlug as CategorySlug;
    if (sheetsByCategory.has(category)) errors.push(`manifest repeats category ${category}`);
    sheetsByCategory.set(category, sheet);

    const expectedSheetPath = sheetByCategory[category];
    if (
      sheet.contactSheet !== expectedSheetPath ||
      sheet.reviewOnly !== true ||
      sheet.qualificationStatus !== "discovery-only-not-candidate"
    ) {
      errors.push(`manifest sheet declaration is invalid for ${category}`);
    }
    if (!Array.isArray(sheet.candidates) || sheet.candidateCount !== sheet.candidates.length) {
      errors.push(`manifest sheet count mismatch for ${category}`);
      continue;
    }

    const sequences = new Set<number>();
    for (const entry of sheet.candidates) {
      entries.push(entry);
      const expectedId = `${category}-${String(entry.sheetSequence).padStart(3, "0")}`;
      if (allIds.has(entry.candidateId)) errors.push(`duplicate candidateId ${entry.candidateId}`);
      allIds.add(entry.candidateId);
      if (
        !Number.isInteger(entry.sheetSequence) ||
        entry.sheetSequence < 1 ||
        entry.sheetSequence > sheet.candidateCount ||
        entry.candidateId !== expectedId
      ) {
        errors.push(`invalid category/sequence binding ${entry.candidateId} in ${category}`);
      }
      if (sequences.has(entry.sheetSequence)) {
        errors.push(`duplicate sheet sequence ${category}:${entry.sheetSequence}`);
      }
      sequences.add(entry.sheetSequence);
      if (
        entry.qualificationStatus !== "discovery-only-not-candidate" ||
        entry.categoryMatch !== "not-individually-reviewed" ||
        entry.metadataGate !== "not-evaluated-for-candidate-admission" ||
        entry.photoAuthenticity !== "unverified-discovery-metadata"
      ) {
        errors.push(`manifest entry is not discovery-only ${entry.candidateId}`);
      }
      if (!entry.removedFromRetainedDiscovery) {
        retainedCounts[category] += 1;
        if (!entry.landingUrl?.startsWith("https://commons.wikimedia.org/wiki/File:")) {
          errors.push(`invalid retained landing URL ${entry.candidateId}`);
        }
        if (retainedLandingUrls.has(entry.landingUrl)) {
          errors.push(`duplicate retained landing URL ${entry.landingUrl}`);
        }
        retainedLandingUrls.add(entry.landingUrl);
      }
    }
    for (let sequence = 1; sequence <= sheet.candidateCount; sequence += 1) {
      if (!sequences.has(sequence)) errors.push(`missing sheet sequence ${category}:${sequence}`);
    }
  }
  for (const category of categories) {
    if (!sheetsByCategory.has(category)) errors.push(`manifest missing category ${category}`);
  }

  const removed = entries.filter((entry) => entry.removedFromRetainedDiscovery);
  const retained = entries.filter((entry) => !entry.removedFromRetainedDiscovery);
  const duplicateTarget = entries.find((entry) => entry.candidateId === removed[0]?.duplicateOf);
  if (
    entries.length !== 177 ||
    allIds.size !== 177 ||
    retained.length !== 176 ||
    removed.length !== 1 ||
    removed[0]?.candidateId !== "guitar-strings-031" ||
    removed[0]?.duplicateOf !== "picks-017" ||
    duplicateTarget?.landingUrl !== removed[0]?.landingUrl ||
    manifest.discoveryEntryCount !== entries.length ||
    manifest.retainedUniqueDiscoveryCount !== retained.length ||
    manifest.removedDuplicateCount !== removed.length
  ) {
    errors.push("manifest frozen entry totals or duplicate explanation are invalid");
  }

  if (!Array.isArray(decisions.decisions) || decisions.decisions.length !== categories.length) {
    errors.push("visual decisions must contain exactly five records");
  }
  const decisionsByCategory = new Map<CategorySlug, VisualDecision>();
  for (const decision of decisions.decisions ?? []) {
    if (!categorySet.has(decision.categorySlug)) {
      errors.push(`decision has unsupported category ${decision.categorySlug}`);
      continue;
    }
    const category = decision.categorySlug as CategorySlug;
    if (decisionsByCategory.has(category)) errors.push(`decision repeats category ${category}`);
    decisionsByCategory.set(category, decision);
    const expectedPath = sheetByCategory[category];
    const categoryIds = new Set(
      (sheetsByCategory.get(category)?.candidates ?? []).map((entry) => entry.candidateId),
    );
    if (
      decision.decision !== "reject-source-set" ||
      decision.sheetPath !== expectedPath ||
      !decision.observation ||
      !Array.isArray(decision.reasonCodes) ||
      decision.reasonCodes.length === 0 ||
      !Array.isArray(decision.representativeIds) ||
      decision.representativeIds.length === 0
    ) {
      errors.push(`invalid sheet decision ${category}`);
    }
    for (const id of decision.representativeIds ?? []) {
      if (!categoryIds.has(id)) errors.push(`representative ${id} is not in ${category}`);
    }

    const absoluteSheetPath = resolve(CATALOG_DIR, expectedPath);
    try {
      const bytes = await readFile(absoluteSheetPath);
      const metadata = await sharp(bytes).metadata();
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      if (
        metadata.format !== "jpeg" ||
        metadata.width !== decision.sheetWidth ||
        metadata.height !== decision.sheetHeight ||
        sha256 !== decision.sheetSha256
      ) {
        errors.push(`contact-sheet bytes do not match decision evidence ${absoluteSheetPath}`);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      errors.push(`failed to inspect contact-sheet evidence ${absoluteSheetPath}: ${detail}`);
    }
  }
  for (const category of categories) {
    if (!decisionsByCategory.has(category)) errors.push(`missing decision ${category}`);
  }

  if (
    audit.status !== "BLOCKED" ||
    audit.acceptedCounts?.total !== 0 ||
    audit.selectedCounts?.total !== 0 ||
    audit.discoveryCounts?.rawContactSheetEntries !== entries.length ||
    audit.discoveryCounts?.retainedUniqueEntries !== retained.length ||
    !objectsEqual(audit.discoveryCounts?.byCategory, retainedCounts) ||
    audit.discoverySourceDistribution?.["commons.wikimedia.org"] !== retained.length ||
    audit.visualReview?.sheetDecisionCount !== decisionsByCategory.size ||
    audit.visualReview?.acceptedForNormalization !== 0 ||
    JSON.stringify(audit.visualReview?.contactSheets) !==
      JSON.stringify(categories.map((category) => sheetByCategory[category])) ||
    audit.candidateQualification?.performed !== false ||
    audit.candidateQualification?.P31OrAuthenticityClaimsPromotedToCandidateEvidence !== false
  ) {
    errors.push("source audit totals or frozen-review declarations are inconsistent");
  }

  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log(
    JSON.stringify(
      {
        frozenAuditEvidenceValid: true,
        candidateSetValid: true,
        catalogReady: false,
        acceptedCandidates: 0,
        rawManifestEntries: entries.length,
        retainedUniqueDiscoveryEntries: retained.length,
        sheetDecisions: decisionsByCategory.size,
        discoveryCountsByCategory: retainedCounts,
        status: audit.status,
      },
      null,
      2,
    ),
  );
}

const command = process.argv[2] ?? "validate";
if (command === "validate") await validate();
else throw new Error(`Unknown command: ${command}`);
