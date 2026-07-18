/**
 * Finalize and validate the Commons ecommerce-image source-set audit.
 *
 * This script does not qualify individual product candidates and performs no
 * network requests. The retained Commons records are discovery-only contact
 * sheet indexes. Five human-authored sheet decisions determine that this
 * source set is unsuitable for ecommerce primary imagery.
 *
 * Usage:
 *   node scripts/import-open-product-catalog.ts finalize-source-set-audit
 *   node scripts/import-open-product-catalog.ts validate
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

type CategorySlug =
  | "guitar-strings"
  | "picks"
  | "capos"
  | "metronomes"
  | "cases-storage";

const ROOT = resolve(import.meta.dirname, "..");
const CATALOG_DIR = resolve(ROOT, "data", "raw", "product-catalog");
const CANDIDATES_PATH = resolve(CATALOG_DIR, "candidates.json");
const AUDIT_PATH = resolve(CATALOG_DIR, "source-audit.json");
const REVIEW_DIR = resolve(CATALOG_DIR, "review");
const MANIFEST_PATH = resolve(REVIEW_DIR, "review-manifest.json");
const DECISIONS_PATH = resolve(REVIEW_DIR, "visual-decisions.json");
const REQUIRED_PER_CATEGORY = 26;

const categories: CategorySlug[] = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];

const sheetByCategory: Record<CategorySlug, string> = {
  "guitar-strings": "review/guitar-strings-contact-sheet.jpg",
  picks: "review/picks-contact-sheet.jpg",
  capos: "review/capos-contact-sheet.jpg",
  metronomes: "review/metronomes-contact-sheet.jpg",
  "cases-storage": "review/cases-storage-contact-sheet.jpg",
};

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

function committedDiscoveryRecords(): any[] {
  const text = execFileSync(
    "git",
    ["show", "HEAD:data/raw/product-catalog/candidates.json"],
    { cwd: ROOT, encoding: "utf8" },
  );
  return JSON.parse(text) as any[];
}

function countByCategory(records: any[]): Record<CategorySlug, number> {
  return Object.fromEntries(
    categories.map((categorySlug) => [
      categorySlug,
      records.filter((record) => record.categorySlug === categorySlug).length,
    ]),
  ) as Record<CategorySlug, number>;
}

async function finalizeSourceSetAudit(): Promise<void> {
  const candidates: any[] = [];
  const audit = await readJson<any>(AUDIT_PATH);
  const manifest = await readJson<any>(MANIFEST_PATH);
  const decisions = await readJson<any>(DECISIONS_PATH);
  const discovery = committedDiscoveryRecords();
  const discoveryById = new Map(discovery.map((record) => [record.candidateId, record]));
  const duplicateId = "guitar-strings-031";
  const duplicateOf = "picks-017";
  const duplicateRecord = discoveryById.get(duplicateOf);

  if (decisions.decisions?.length !== categories.length) {
    throw new Error(`Expected ${categories.length} sheet decisions`);
  }
  if (manifest.sheets?.length !== categories.length) {
    throw new Error(`Expected ${categories.length} contact sheets`);
  }

  for (const sheet of manifest.sheets) {
    sheet.reviewOnly = true;
    sheet.qualificationStatus = "discovery-only-not-candidate";
    sheet.candidates = sheet.candidates.map((entry: any) => {
      const record = discoveryById.get(entry.candidateId);
      if (record) {
        return {
          candidateId: entry.candidateId,
          landingUrl: record.landingUrl,
          sourceTitle: record.sourceTitle,
          sheetSequence: Number.parseInt(entry.candidateId.split("-").at(-1), 10),
          reviewImageBasis: entry.reviewImageBasis,
          qualificationStatus: "discovery-only-not-candidate",
          categoryMatch: "not-individually-reviewed",
          metadataGate: "not-evaluated-for-candidate-admission",
          photoAuthenticity: "unverified-discovery-metadata",
        };
      }
      if (entry.candidateId === duplicateId && duplicateRecord) {
        return {
          candidateId: duplicateId,
          landingUrl: duplicateRecord.landingUrl,
          sourceTitle: duplicateRecord.sourceTitle,
          sheetSequence: 31,
          reviewImageBasis: entry.reviewImageBasis,
          qualificationStatus: "discovery-only-not-candidate",
          categoryMatch: "not-individually-reviewed",
          metadataGate: "not-evaluated-for-candidate-admission",
          photoAuthenticity: "unverified-discovery-metadata",
          removedFromRetainedDiscovery: true,
          removalReason: "duplicate-landing-url-and-wrong-category",
          duplicateOf,
        };
      }
      throw new Error(`Manifest entry has no discovery record: ${entry.candidateId}`);
    });
  }

  const rawManifestEntries = manifest.sheets.reduce(
    (sum: number, sheet: any) => sum + sheet.candidates.length,
    0,
  );
  const retainedEntries = manifest.sheets.flatMap((sheet: any) =>
    sheet.candidates.filter((entry: any) => !entry.removedFromRetainedDiscovery),
  );
  const retainedCounts = countByCategory(discovery);
  manifest.schemaVersion = "2.0.0";
  manifest.poolType = "metadata-discovery-only";
  manifest.candidateQualificationPerformed = false;
  manifest.discoveryEntryCount = rawManifestEntries;
  manifest.retainedUniqueDiscoveryCount = retainedEntries.length;
  manifest.removedDuplicateCount = rawManifestEntries - retainedEntries.length;
  manifest.decisionsFile = "review/visual-decisions.json";
  manifest.visualReview = {
    scope: decisions.reviewScope,
    reviewer: decisions.reviewer,
    reviewedAt: decisions.reviewedAt,
    decisionCount: decisions.decisions.length,
    decisions: decisions.decisions.map((decision: any) => ({
      categorySlug: decision.categorySlug,
      decision: decision.decision,
      sheetPath: decision.sheetPath,
    })),
    itemByItemQualificationPerformed: false,
  };

  const previousLicenseDistribution =
    audit.discoveryLicenseDistribution ?? audit.licenseDistribution ?? {};
  audit.schemaVersion = "3.0.0";
  audit.status = "BLOCKED";
  audit.scope =
    "Wikimedia Commons metadata discovery and category-level contact-sheet suitability audit; no accepted product-image candidates";
  audit.acceptedCounts = {
    ...Object.fromEntries(categories.map((categorySlug) => [categorySlug, 0])),
    total: 0,
  };
  audit.selectedCounts = audit.acceptedCounts;
  audit.sourceDistribution = {};
  audit.licenseDistribution = {};
  audit.discoveryCounts = {
    rawContactSheetEntries: rawManifestEntries,
    retainedUniqueEntries: retainedEntries.length,
    byCategory: retainedCounts,
    removedDuplicates: [
      {
        id: duplicateId,
        duplicateOf,
        reason: "same landing URL appeared in strings and picks; retained only in its discovery category",
      },
    ],
  };
  audit.discoverySourceDistribution = {
    "commons.wikimedia.org": retainedEntries.length,
  };
  audit.discoveryLicenseDistribution = previousLicenseDistribution;
  audit.candidateQualification = {
    performed: false,
    reason:
      "Category-level contact-sheet review rejected Commons as a source set before item-level candidate qualification.",
    P31OrAuthenticityClaimsPromotedToCandidateEvidence: false,
  };
  audit.visualReview = {
    scope: decisions.reviewScope,
    sheetDecisionCount: decisions.decisions.length,
    itemByItemQualificationPerformed: false,
    acceptedForNormalization: 0,
    passCounts: Object.fromEntries(categories.map((categorySlug) => [categorySlug, 0])),
    shortfalls: Object.fromEntries(
      categories.map((categorySlug) => [categorySlug, REQUIRED_PER_CATEGORY]),
    ),
    decisionsFile: "review/visual-decisions.json",
    contactSheets: categories.map((categorySlug) => sheetByCategory[categorySlug]),
    blockingConclusion:
      "The Commons discovery pool is not suitable for ecommerce primary imagery; no individual record is promoted to candidate status.",
  };
  if (audit.sources?.[0]) {
    audit.sources[0].selected = 0;
    audit.sources[0].acceptedCandidates = 0;
    audit.sources[0].retainedDiscoveryRecords = retainedEntries.length;
  }

  await writeFile(CANDIDATES_PATH, "[]\n", "utf8");
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await writeFile(AUDIT_PATH, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  console.log(
    JSON.stringify(
      {
        acceptedCandidates: candidates.length,
        rawManifestEntries,
        retainedDiscoveryEntries: retainedEntries.length,
        sheetDecisions: decisions.decisions.length,
        status: audit.status,
      },
      null,
      2,
    ),
  );
}

async function validate(): Promise<void> {
  const errors: string[] = [];
  const candidates = await readJson<any[]>(CANDIDATES_PATH);
  const audit = await readJson<any>(AUDIT_PATH);
  const manifest = await readJson<any>(MANIFEST_PATH);
  const decisions = await readJson<any>(DECISIONS_PATH);

  if (candidates.length !== 0) errors.push(`candidates must be empty, found ${candidates.length}`);
  if (decisions.decisions?.length !== categories.length) {
    errors.push(`expected ${categories.length} sheet decisions`);
  }
  const decisionCategories = new Set(
    (decisions.decisions ?? []).map((decision: any) => decision.categorySlug),
  );
  for (const categorySlug of categories) {
    const decision = decisions.decisions?.find(
      (item: any) => item.categorySlug === categorySlug,
    );
    if (!decisionCategories.has(categorySlug)) errors.push(`missing decision ${categorySlug}`);
    if (
      decision?.decision !== "reject-source-set" ||
      decision?.sheetPath !== sheetByCategory[categorySlug] ||
      !decision?.observation ||
      !decision?.reasonCodes?.length ||
      !decision?.representativeIds?.length
    ) {
      errors.push(`invalid sheet decision ${categorySlug}`);
    }
  }

  if (manifest.sheets?.length !== categories.length) errors.push("manifest must contain five sheets");
  const entries = (manifest.sheets ?? []).flatMap((sheet: any) => sheet.candidates ?? []);
  const removed = entries.filter((entry: any) => entry.removedFromRetainedDiscovery);
  const retained = entries.filter((entry: any) => !entry.removedFromRetainedDiscovery);
  if (entries.length !== 177) errors.push(`manifest entries ${entries.length}, expected 177`);
  if (retained.length !== 176) errors.push(`retained discovery ${retained.length}, expected 176`);
  if (
    removed.length !== 1 ||
    removed[0]?.candidateId !== "guitar-strings-031" ||
    removed[0]?.duplicateOf !== "picks-017"
  ) {
    errors.push("manifest duplicate explanation is invalid");
  }
  const landingUrls = new Set<string>();
  for (const entry of retained) {
    if (
      entry.qualificationStatus !== "discovery-only-not-candidate" ||
      entry.metadataGate !== "not-evaluated-for-candidate-admission" ||
      entry.photoAuthenticity !== "unverified-discovery-metadata" ||
      !entry.landingUrl?.startsWith("https://commons.wikimedia.org/wiki/File:")
    ) {
      errors.push(`invalid discovery entry ${entry.candidateId}`);
    }
    if (landingUrls.has(entry.landingUrl)) {
      errors.push(`duplicate retained landing URL ${entry.landingUrl}`);
    }
    landingUrls.add(entry.landingUrl);
  }
  for (const sheet of manifest.sheets ?? []) {
    if (sheet.candidateCount !== sheet.candidates.length) {
      errors.push(`sheet count mismatch ${sheet.categorySlug}`);
    }
    try {
      await stat(resolve(CATALOG_DIR, sheet.contactSheet));
    } catch {
      errors.push(`missing contact sheet ${sheet.contactSheet}`);
    }
  }

  const retainedCounts = Object.fromEntries(
    categories.map((categorySlug) => [
      categorySlug,
      retained.filter((entry: any) => entry.candidateId.startsWith(`${categorySlug}-`)).length,
    ]),
  );
  const discoveryLicenseTotal = Object.values(
    audit.discoveryLicenseDistribution ?? {},
  ).reduce((sum: number, count) => sum + Number(count), 0);
  if (
    audit.status !== "BLOCKED" ||
    audit.acceptedCounts?.total !== 0 ||
    audit.selectedCounts?.total !== 0 ||
    audit.discoveryCounts?.rawContactSheetEntries !== 177 ||
    audit.discoveryCounts?.retainedUniqueEntries !== 176 ||
    JSON.stringify(audit.discoveryCounts?.byCategory) !== JSON.stringify(retainedCounts) ||
    audit.discoverySourceDistribution?.["commons.wikimedia.org"] !== 176 ||
    discoveryLicenseTotal !== 176 ||
    audit.visualReview?.sheetDecisionCount !== 5 ||
    audit.visualReview?.acceptedForNormalization !== 0
  ) {
    errors.push("source audit totals/distributions are inconsistent");
  }

  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log(
    JSON.stringify(
      {
        metadataDiscoveryValid: true,
        candidateSetValid: true,
        catalogReady: false,
        acceptedCandidates: 0,
        rawManifestEntries: entries.length,
        retainedUniqueDiscoveryEntries: retained.length,
        sheetDecisions: decisions.decisions.length,
        discoveryCountsByCategory: retainedCounts,
        status: audit.status,
      },
      null,
      2,
    ),
  );
}

const command = process.argv[2] ?? "validate";
if (command === "finalize-source-set-audit") await finalizeSourceSetAudit();
else if (command === "validate") await validate();
else throw new Error(`Unknown command: ${command}`);
