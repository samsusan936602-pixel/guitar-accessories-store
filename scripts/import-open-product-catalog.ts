/**
 * Validate the frozen Commons ecommerce-image source-set audit.
 *
 * This script does not qualify individual product candidates and performs no
 * network requests. The retained Commons records are discovery-only contact
 * sheet indexes. Five human-authored sheet decisions determine that this
 * source set is unsuitable for ecommerce primary imagery.
 *
 * The acquisition/finalization implementation was removed after the audit was
 * frozen. Its evidence remains in the review manifest and contact sheets.
 *
 * Usage: node scripts/import-open-product-catalog.ts validate
 */
import { readFile, stat } from "node:fs/promises";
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
const VALIDATE_COMMAND = "node scripts/import-open-product-catalog.ts validate";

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

async function validate(): Promise<void> {
  const errors: string[] = [];
  const candidates = await readJson<any[]>(CANDIDATES_PATH);
  const audit = await readJson<any>(AUDIT_PATH);
  const manifest = await readJson<any>(MANIFEST_PATH);
  const decisions = await readJson<any>(DECISIONS_PATH);

  if (candidates.length !== 0) errors.push(`candidates must be empty, found ${candidates.length}`);
  if (
    audit.reproducibility?.command !== VALIDATE_COMMAND ||
    audit.reproducibility?.validationCommand !== VALIDATE_COMMAND ||
    !Array.isArray(audit.reproducibility?.supportedCommands) ||
    audit.reproducibility.supportedCommands.length !== 1 ||
    audit.reproducibility.supportedCommands[0] !== VALIDATE_COMMAND
  ) {
    errors.push("source audit must declare validate as its only supported command");
  }
  const serializedAudit = JSON.stringify(audit);
  const staleCandidateEvidenceClaims = [
    "Each candidate records",
    "candidate records the embedded",
    "node scripts/import-open-product-catalog.ts acquire",
    "finalize-source-set-audit",
  ];
  for (const claim of staleCandidateEvidenceClaims) {
    if (serializedAudit.includes(claim)) {
      errors.push(`source audit contains stale claim: ${claim}`);
    }
  }
  const licenseEvidenceStatement = audit.sources?.[0]?.itemLevelLicenseEvidence ?? "";
  if (
    !licenseEvidenceStatement.includes("unqualified discovery indexes") ||
    !licenseEvidenceStatement.includes("not individually authenticated") ||
    !licenseEvidenceStatement.includes("not") ||
    !licenseEvidenceStatement.includes("candidate evidence")
  ) {
    errors.push("source audit must describe item metadata as unqualified discovery evidence");
  }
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
  if (
    manifest.poolType !== "metadata-discovery-only" ||
    manifest.candidateQualificationPerformed !== false
  ) {
    errors.push("manifest must be frozen as discovery-only with no candidate qualification");
  }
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
  for (const entry of entries) {
    if (
      entry.qualificationStatus !== "discovery-only-not-candidate" ||
      entry.categoryMatch !== "not-individually-reviewed" ||
      entry.metadataGate !== "not-evaluated-for-candidate-admission" ||
      entry.photoAuthenticity !== "unverified-discovery-metadata"
    ) {
      errors.push(`manifest entry is not discovery-only ${entry.candidateId}`);
    }
  }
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
    audit.visualReview?.acceptedForNormalization !== 0 ||
    audit.candidateQualification?.performed !== false ||
    audit.candidateQualification?.P31OrAuthenticityClaimsPromotedToCandidateEvidence !== false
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
if (command === "validate") await validate();
else throw new Error(`Unknown command: ${command}`);
