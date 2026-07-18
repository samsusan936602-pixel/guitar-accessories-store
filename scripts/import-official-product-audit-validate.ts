// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { readFile } from "node:fs/promises";
import path from "node:path";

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

const candidatesDoc = JSON.parse(
  await readFile(path.join(DIR, "candidates.json"), "utf8"),
);
const sourcesDoc = JSON.parse(
  await readFile(path.join(DIR, "source-audit.json"), "utf8"),
);
const acceptedDoc = JSON.parse(
  await readFile(path.join(DIR, "accepted-manifest.json"), "utf8"),
);
const rejectedDoc = JSON.parse(
  await readFile(path.join(DIR, "rejected-manifest.json"), "utf8"),
);

const errors = [];
const candidates = candidatesDoc.candidates;
const accepted = acceptedDoc.candidates;
const rejected = rejectedDoc.candidates;

if (sourcesDoc.sources.length < 20) {
  errors.push(`Only ${sourcesDoc.sources.length} official suppliers audited`);
}
for (const category of categories) {
  const relevantSources = sourcesDoc.sources.filter((source) =>
    source.categories.includes(category)
  );
  if (relevantSources.length < 3) {
    errors.push(`${category} has only ${relevantSources.length} audited sources`);
  }
}
if (candidates.length !== accepted.length + rejected.length) {
  errors.push("Accepted/rejected manifests do not partition all candidates");
}

for (const candidate of candidates) {
  const prefix = candidate.auditId;
  if (!categories.includes(candidate.category)) {
    errors.push(`${prefix}: invalid category`);
  }
  if (!candidate.procurementEvidence?.officialProductUrl) {
    errors.push(`${prefix}: missing official procurement URL`);
  }
  if (!candidate.modelOrSku) errors.push(`${prefix}: missing model/SKU`);
  if (!candidate.imageEvidence?.sourceUrl) {
    errors.push(`${prefix}: missing source image URL`);
  }
  if (
    !candidate.imageEvidence?.width ||
    !candidate.imageEvidence?.height ||
    !candidate.imageEvidence?.format ||
    !/^[a-f0-9]{64}$/.test(candidate.imageEvidence?.sha256 ?? "")
  ) {
    errors.push(`${prefix}: incomplete image dimensions/format/SHA-256`);
  }
  if (
    !candidate.rightsEvidence?.url ||
    !candidate.rightsEvidence?.exactQuote
  ) {
    errors.push(`${prefix}: missing exact commercial-rights evidence`);
  }
  const robotsPass =
    candidate.robotsEvidence?.productPathAllowed === true ||
    candidate.robotsEvidence?.fileHtmlAllowed === true;
  if (!candidate.robotsEvidence?.url || !robotsPass) {
    errors.push(`${prefix}: robots product-path evidence is not affirmative`);
  }
  if (candidate.decision === "accepted") {
    if (candidate.imageEvidence.longestEdge < 1600) {
      errors.push(`${prefix}: accepted below 1600 px`);
    }
    if (
      ![
        "human-reviewed-real-photo",
        "file-page-and-exif-confirmed-photograph",
        "embedded-metadata-and-human-reviewed-real-photo",
      ].includes(candidate.realPhotoEvidence?.status)
    ) {
      errors.push(`${prefix}: accepted without human real-photo evidence`);
    }
    if (candidate.rejectionReasons.length) {
      errors.push(`${prefix}: accepted with rejection reasons`);
    }
  }
}

const acceptedHashes = Map.groupBy(
  accepted,
  (candidate) => candidate.imageEvidence.sha256,
);
for (const [hash, sameImage] of acceptedHashes) {
  if (new Set(sameImage.map((candidate) => candidate.modelOrSku)).size > 1) {
    errors.push(
      `Accepted image ${hash} is reused across different SKUs: ${
        sameImage.map((candidate) => candidate.modelOrSku).join(", ")
      }`,
    );
  }
}

const computedGate =
  accepted.length >= 101 &&
  categories.every(
    (category) =>
      accepted.filter((candidate) => candidate.category === category).length >=
      20,
  );
if (acceptedDoc.gatePassed !== computedGate) {
  errors.push("Recorded import gate does not match computed gate");
}
if (!computedGate && candidatesDoc.status !== "BLOCKED") {
  errors.push("Failed import gate is not recorded as BLOCKED");
}

const result = {
  valid: errors.length === 0,
  errors,
  sourceCount: sourcesDoc.sources.length,
  candidateCount: candidates.length,
  acceptedCount: accepted.length,
  rejectedCount: rejected.length,
  importGatePassed: computedGate,
};
console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;
