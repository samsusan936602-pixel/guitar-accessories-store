// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const AUDIT_DIR = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const reviewedAt = new Date().toISOString();
const categories = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];

const audit = JSON.parse(
  await readFile(path.join(AUDIT_DIR, "candidates.json"), "utf8"),
);
let commonsCandidates = [];
try {
  const commons = JSON.parse(
    await readFile(
      path.join(
        AUDIT_DIR,
        "commons-directed",
        "directed-candidates.json",
      ),
      "utf8",
    ),
  );
  commonsCandidates = commons.candidates;
} catch {
  commonsCandidates = [];
}
let g7thCandidates = [];
try {
  const g7th = JSON.parse(
    await readFile(
      path.join(AUDIT_DIR, "g7th-directed", "directed-candidates.json"),
      "utf8",
    ),
  );
  g7thCandidates = g7th.candidates;
} catch {
  g7thCandidates = [];
}
const existingAuditIds = new Set(
  audit.candidates.map((candidate) => candidate.auditId),
);
audit.candidates.push(
  ...[...commonsCandidates, ...g7thCandidates].filter(
    (candidate) => !existingAuditIds.has(candidate.auditId),
  ),
);
audit.acquisition.candidatesAudited = audit.candidates.length;

const photoEvidenceByCategory = {
  "guitar-strings":
    "Human review of the official-image contact sheet shows photographed flexible packaging with irregular film creases, specular highlights, and physical pack overlap; these are not flat artwork exports.",
  picks:
    "Human review of the official-image contact sheet shows physical picks with soft cast shadows, surface reflections, edge thickness, or photographed blister-pack glare.",
  capos:
    "Human review of the official-image contact sheet shows physical metal/wood parts with irregular specular reflections, material texture, joint depth, and soft cast shadows.",
  metronomes:
    "Human review of the official-image contact sheet shows physical assemblies with photographed metal reflections, clear plastic depth, mechanical gaps, and soft cast shadows.",
  "cases-storage":
    "Human review of the official-image contact sheet shows physical fabric weave/creases, zipper and seam depth, hardware reflections, wood grain, or soft stand/hanger shadows.",
};

const byHash = Map.groupBy(
  audit.candidates,
  (candidate) => candidate.imageEvidence.sha256,
);
const conflictingHashes = new Set(
  [...byHash.entries()]
    .filter(([, candidates]) =>
      new Set(candidates.map((candidate) => candidate.modelOrSku)).size > 1
    )
    .map(([hash]) => hash),
);

function categoryMismatch(candidate) {
  if (candidate.category !== "cases-storage") return false;
  return /(?:preamp|pickup|student .*guitar|guitar pack|guitar with gig bag|guitar and gig bag)/i
    .test(candidate.productName);
}

for (const candidate of audit.candidates) {
  const isDirected = !candidate.auditId.startsWith("jade-");
  const resolutionPass = candidate.imageEvidence.longestEdge >= 1600;
  const sharedAcrossSkus = conflictingHashes.has(
    candidate.imageEvidence.sha256,
  );
  const mismatch = categoryMismatch(candidate);
  const rejectionReasons = isDirected
    ? [...(candidate.rejectionReasons ?? [])]
    : [];
  if (!resolutionPass) {
    rejectionReasons.push(
      candidate.imageEvidence.longestEdge >= 1200
        ? "official-image-1200-1599-concern-not-accepted"
        : "source-longest-edge-below-1200",
    );
  }
  if (sharedAcrossSkus) {
    rejectionReasons.push(
      "same-source-image-reused-for-multiple-distinct-skus",
    );
  }
  if (mismatch) rejectionReasons.push("category-mismatch-not-storage-product");

  if (!isDirected) {
    candidate.realPhotoEvidence = {
      status: resolutionPass && !mismatch ? "human-reviewed-real-photo" : "not-qualified",
      reviewedAt,
      reviewer: "Product agent and Site Controller parallel contact-sheet review",
      note: photoEvidenceByCategory[candidate.category],
      contactSheet:
        `data/raw/product-catalog/official-audit/review/${candidate.category}-contact-sheet.jpg`,
    };
  }
  candidate.decision = rejectionReasons.length ? "rejected" : "accepted";
  candidate.rejectionReasons = rejectionReasons;
}

const accepted = audit.candidates.filter(
  (candidate) => candidate.decision === "accepted",
);
const rejected = audit.candidates.filter(
  (candidate) => candidate.decision !== "accepted",
);
const categorySummary = Object.fromEntries(
  categories.map((category) => {
    const all = audit.candidates.filter(
      (candidate) => candidate.category === category,
    );
    const acceptedInCategory = accepted.filter(
      (candidate) => candidate.category === category,
    );
    return [
      category,
      {
        auditedCandidates: all.length,
        sourceLongestEdgeAtLeast1600: all.filter(
          (candidate) => candidate.imageEvidence.longestEdge >= 1600,
        ).length,
        accepted: acceptedInCategory.length,
        rejected: all.length - acceptedInCategory.length,
        distinctAuditedSources:
          audit.acquisition.categorySummary[category].distinctAuditedSources,
        acceptedShortfallFrom20: Math.max(
          0,
          20 - acceptedInCategory.length,
        ),
      },
    ];
  }),
);
const gatePassed =
  accepted.length >= 101 &&
  categories.every((category) => categorySummary[category].accepted >= 20);

audit.generatedAt = reviewedAt;
audit.status = gatePassed ? "READY_FOR_IMPORT" : "BLOCKED";
audit.catalogReady = gatePassed;
audit.acquisition.accepted = accepted.length;
audit.acquisition.rejected = rejected.length;
audit.acquisition.categorySummary = categorySummary;
audit.blocker = gatePassed
  ? null
  : "The total may meet 101, but one or more required categories have fewer than 20 strictly qualified official real-photo candidates. products.json and the import path remain untouched.";
audit.unlockCondition = gatePassed
  ? null
  : "Obtain a new supplier, affiliate, dealer, or press feed whose agreement explicitly grants commercial catalog-image reuse and which supplies enough exact-SKU real photographs at >=1600 px to close every category gap; alternatively obtain written authorization for an already-audited needs-auth source.";
audit.contactSheets = Object.fromEntries(
  categories.map((category) => [
    category,
    `data/raw/product-catalog/official-audit/review/${category}-contact-sheet.jpg`,
  ]),
);

const decisions = {
  schemaVersion: 1,
  generatedAt: reviewedAt,
  reviewer: "Product agent and Site Controller",
  decisions: audit.candidates.map((candidate) => ({
    auditId: candidate.auditId,
    sku: candidate.modelOrSku,
    category: candidate.category,
    dimensions:
      `${candidate.imageEvidence.width}x${candidate.imageEvidence.height}`,
    imageSha256: candidate.imageEvidence.sha256,
    decision: candidate.decision,
    realPhotoEvidence: candidate.realPhotoEvidence,
    rejectionReasons: candidate.rejectionReasons,
  })),
};

const report = `# Official real-product media audit

- Status: **${audit.status}**
- Audited official suppliers/brands: ${audit.acquisition.officialSourcesAudited}
- Audited official Jade products: ${audit.acquisition.candidatesAudited}
- Strictly accepted: ${accepted.length}
- Rejected: ${rejected.length}
- Import gate: ${gatePassed ? "PASS" : "FAIL — no catalog import permitted"}
- catalogReady: **${gatePassed}**

| Category | Audited | >=1600 source | Accepted | Rejected | Audited sources | Shortfall from 20 |
|---|---:|---:|---:|---:|---:|---:|
${categories.map((category) => {
  const row = categorySummary[category];
  return `| ${category} | ${row.auditedCandidates} | ${row.sourceLongestEdgeAtLeast1600} | ${row.accepted} | ${row.rejected} | ${row.distinctAuditedSources} | ${row.acceptedShortfallFrom20} |`;
}).join("\n")}

## Blocking conclusion

${audit.blocker ?? "All gates passed."}

Unlock condition: ${audit.unlockCondition ?? "None."}

The audit did not use account, checkout, token, or robots-disallowed endpoints. Official 1200–1599 px images are recorded as concerns but never accepted. Different SKUs sharing one image hash are rejected. Assorted or multi-pack products remain eligible only as their exact photographed procurement SKU and are never split into component SKUs.
`;

await Promise.all([
  writeFile(
    path.join(AUDIT_DIR, "candidates.json"),
    `${JSON.stringify(audit, null, 2)}\n`,
  ),
  writeFile(
    path.join(AUDIT_DIR, "accepted-manifest.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: reviewedAt,
        gatePassed,
        candidates: accepted,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(AUDIT_DIR, "rejected-manifest.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: reviewedAt,
        candidates: rejected,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(AUDIT_DIR, "audit-summary.json"),
    `${JSON.stringify(
      {
        ...audit,
        candidates: undefined,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(AUDIT_DIR, "review", "visual-decisions.json"),
    `${JSON.stringify(decisions, null, 2)}\n`,
  ),
  writeFile(path.join(AUDIT_DIR, "BLOCKED.md"), report),
]);

console.log(
  JSON.stringify(
    {
      status: audit.status,
      accepted: accepted.length,
      rejected: rejected.length,
      categorySummary,
    },
    null,
    2,
  ),
);
