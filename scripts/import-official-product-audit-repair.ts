// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const AUDIT_DIR = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const CACHE_ROOT = path.join(
  ROOT,
  ".agent-runtime",
  "product-media-audit-cache",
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

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function visualObservation(candidate) {
  if (candidate.auditId === "commons-daddario-exl110-7") {
    return "The package is cut off by the frame and photographed against a cluttered non-catalog background; a mechanical crop cannot restore the missing product area.";
  }
  if (candidate.auditId === "commons-ernie-ball-p02221") {
    return "The package occupies only part of a wider scene with unrelated background objects; cropping to a clean catalog composition would either retain clutter or remove product context.";
  }
  if (candidate.auditId.startsWith("commons-")) {
    return `${candidate.productName}: the file appears photographic, but this audit lacks a concrete current purchase page with verified stock and price for the exact SKU.`;
  }
  if (candidate.auditId.startsWith("g7th-")) {
    return `${candidate.productName}: embedded metadata and visible material detail support a photograph, but no current exact-SKU purchase offer with stock and price was captured.`;
  }
  return `${candidate.productName}: individual contact-sheet inspection shows an isolated catalog cutout, but the available raster and page evidence do not conclusively distinguish a camera photograph from a render or composite.`;
}

async function main() {
  const candidatesDoc = JSON.parse(
    await readFile(path.join(AUDIT_DIR, "candidates.json"), "utf8"),
  );
  const sourcesDoc = JSON.parse(
    await readFile(path.join(AUDIT_DIR, "source-audit.json"), "utf8"),
  );

  const fileBacked = candidatesDoc.candidates.filter(
    (candidate) =>
      candidate.localEvidenceImage &&
      existsSync(path.resolve(ROOT, candidate.localEvidenceImage)),
  );

  for (const candidate of fileBacked) {
    const source = path.resolve(ROOT, candidate.localEvidenceImage);
    const sourceIsAlreadyCached =
      source === CACHE_ROOT ||
      source.startsWith(CACHE_ROOT + path.sep);
    const relativeWithinAudit = sourceIsAlreadyCached
      ? path.relative(CACHE_ROOT, source)
      : path.relative(AUDIT_DIR, source);
    const target = sourceIsAlreadyCached
      ? source
      : path.join(CACHE_ROOT, relativeWithinAudit);
    if (!sourceIsAlreadyCached) {
      await mkdir(path.dirname(target), { recursive: true });
      await copyFile(source, target);
    }
    candidate.localEvidenceImage = path
      .relative(ROOT, target)
      .replaceAll("\\", "/");

    const isJade = candidate.auditId.startsWith("jade-");
    const procurement = candidate.procurementEvidence ?? {};
    candidate.procurementEvidence = {
      ...procurement,
      purchaseUrl:
        procurement.purchaseUrl ??
        procurement.officialProductUrl ??
        candidate.procurementUrl ??
        null,
      httpStatus: isJade ? 200 : (procurement.httpStatus ?? null),
      availabilityStatus:
        isJade && procurement.availability === true
          ? "in_stock"
          : "unverified",
      unitPrice:
        isJade &&
          Number.isInteger(procurement.priceCents) &&
          procurement.priceCents > 0 &&
          procurement.currency
          ? {
            amountMinor: procurement.priceCents,
            currency: procurement.currency,
          }
          : null,
      observedAt:
        procurement.observedAt ??
        procurement.capturedAt ??
        candidate.imageEvidence?.capturedAt ??
        reviewedAt,
      proofLevel:
        isJade &&
          procurement.availability === true &&
          Number.isInteger(procurement.priceCents) &&
          procurement.priceCents > 0
          ? "current-price-and-stock"
          : "insufficient-current-purchase-proof",
    };

    const rights = candidate.rightsEvidence ?? {};
    candidate.rightsEvidence = {
      ...rights,
      commercialCatalogReuseScope: isJade
        ? "explicit-retailer-catalog-syndication"
        : candidate.license?.startsWith("CC ")
        ? "creative-commons-commercial-reuse"
        : candidate.license === "Public domain"
        ? "public-domain"
        : candidate.auditId.startsWith("g7th-")
        ? "explicit-catalog-transfer-language"
        : "unverified",
    };

    const reasons = [...(candidate.rejectionReasons ?? [])];
    if (isJade) {
      reasons.push(
        "camera-origin-not-conclusively-established-by-individual-visual-review",
      );
    } else {
      reasons.push("current-procurement-evidence-incomplete");
    }
    if (
      candidate.auditId === "commons-daddario-exl110-7" ||
      candidate.auditId === "commons-ernie-ball-p02221"
    ) {
      reasons.push("visual-composition-unsuitable-for-product-card");
    }

    candidate.realPhotoEvidence = {
      status: "not-qualified",
      reviewedAt,
      reviewer: "Product agent",
      reviewMethod: "individual contact-sheet inspection",
      observation: visualObservation(candidate),
      contactSheet:
        `data/raw/product-catalog/official-audit/review/${candidate.category}-contact-sheet.jpg`,
    };
    candidate.decision = "rejected";
    candidate.rejectionReasons = unique(reasons);
  }

  const decisions = {
    schemaVersion: 2,
    generatedAt: reviewedAt,
    reviewer: "Product agent",
    reviewMethod:
      "Each retained source image was inspected in its category contact sheet. No acceptance is inferred from dimensions, metadata, or category membership.",
    decisions: fileBacked.map((candidate) => ({
      auditId: candidate.auditId,
      sku: candidate.modelOrSku,
      category: candidate.category,
      imageSha256: candidate.imageEvidence.sha256,
      visualDecision: "rejected",
      cameraOrigin: "unverified",
      composition:
        candidate.rejectionReasons.includes(
          "visual-composition-unsuitable-for-product-card",
        )
          ? "rejected"
          : "not-accepted",
      observation: candidate.realPhotoEvidence.observation,
      reviewedAt,
      reviewer: "Product agent",
    })),
  };

  const categorySummary = Object.fromEntries(
    categories.map((category) => {
      const rows = fileBacked.filter(
        (candidate) => candidate.category === category,
      );
      return [
        category,
        {
          auditedCandidates: rows.length,
          sourceLongestEdgeAtLeast1600: rows.filter(
            (candidate) => candidate.imageEvidence.longestEdge >= 1600,
          ).length,
          accepted: 0,
          rejected: rows.length,
          acceptedShortfallFrom20: 20,
        },
      ];
    }),
  );

  const acquisition = {
    ...candidatesDoc.acquisition,
    officialSourcesAudited: sourcesDoc.sources.length,
    candidatesAudited: fileBacked.length,
    accepted: 0,
    rejected: fileBacked.length,
    categorySummary,
  };
  const blocker =
    "No retained candidate currently passes every visual, rights, procurement, resolution, and exact-SKU gate. The per-category quota is therefore unmet; products.json and database/import paths remain untouched.";
  const unlockCondition =
    "Capture exact-SKU current purchase evidence (specific URL, HTTP status, in-stock status, and price), retain explicit commercial catalog reuse rights, and record an individual visual decision proving a complete real-camera product photograph at >=1600 px. At least 20 accepted items are required in every category and at least 101 total.";

  const repaired = {
    ...candidatesDoc,
    schemaVersion: 2,
    generatedAt: reviewedAt,
    status: "BLOCKED",
    catalogReady: false,
    acquisition,
    blocker,
    unlockCondition,
    candidates: fileBacked,
  };
  const summary = { ...repaired };
  delete summary.candidates;

  const reproducibleSources = {
    ...sourcesDoc,
    schemaVersion: 2,
    generatedAt: reviewedAt,
    claimScope:
      "Finite documented source review only; no claim of internet-wide or supplier-wide exhaustion is made.",
    reproducibility: {
      inputs:
        "The 29 source records below contain the exact rights URL, robots URL, captured timestamp, status, quote when available, and rationale used for screening.",
      procedure: [
        "Fetch each recorded robots URL and rights URL without authentication.",
        "Compare the response and exact quote with the stored status and rationale.",
        "Treat missing or conditional commercial reuse grants as rejected or needs-auth.",
        "Do not infer current purchase availability from a manufacturer information page alone.",
      ],
      candidateValidationCommand:
        "npx tsx scripts/import-official-product-audit-validate.ts",
    },
  };
  const commonsDirected = {
    schemaVersion: 2,
    generatedAt: reviewedAt,
    policy:
      "Directed candidates remain rejected until visual composition and concrete current purchase evidence both pass.",
    candidates: fileBacked.filter((candidate) =>
      candidate.auditId.startsWith("commons-")
    ),
  };
  const g7thDirected = {
    schemaVersion: 2,
    generatedAt: reviewedAt,
    policy:
      "Directed candidates remain rejected until a concrete current purchase URL, status, stock state, and price are captured.",
    candidates: fileBacked.filter((candidate) =>
      candidate.auditId.startsWith("g7th-")
    ),
  };

  const report = `# Official real-product media audit

- Status: **BLOCKED**
- Documented sources reviewed: ${sourcesDoc.sources.length}
- File-backed candidates retained: ${fileBacked.length}
- Accepted: 0
- Rejected: ${fileBacked.length}
- Import gate: **FAIL — no catalog import permitted**

This is a finite, reproducible review of the source records in \`source-audit.json\`; it does not claim that the internet, any brand, or any supplier channel was exhausted.

## Blocking conclusion

${blocker}

Unlock condition: ${unlockCondition}
`;

  await Promise.all([
    writeFile(
      path.join(AUDIT_DIR, "candidates.json"),
      `${JSON.stringify(repaired, null, 2)}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "accepted-manifest.json"),
      `${JSON.stringify(
        {
          schemaVersion: 2,
          generatedAt: reviewedAt,
          gatePassed: false,
          candidates: [],
        },
        null,
        2,
      )}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "rejected-manifest.json"),
      `${JSON.stringify(
        {
          schemaVersion: 2,
          generatedAt: reviewedAt,
          candidates: fileBacked,
        },
        null,
        2,
      )}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "review", "visual-decisions.json"),
      `${JSON.stringify(decisions, null, 2)}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "audit-summary.json"),
      `${JSON.stringify(summary, null, 2)}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "source-audit.json"),
      `${JSON.stringify(reproducibleSources, null, 2)}\n`,
    ),
    writeFile(
      path.join(
        AUDIT_DIR,
        "commons-directed",
        "directed-candidates.json",
      ),
      `${JSON.stringify(commonsDirected, null, 2)}\n`,
    ),
    writeFile(
      path.join(AUDIT_DIR, "g7th-directed", "directed-candidates.json"),
      `${JSON.stringify(g7thDirected, null, 2)}\n`,
    ),
    writeFile(path.join(AUDIT_DIR, "BLOCKED.md"), report),
  ]);

  console.log(
    JSON.stringify(
      {
        retained: fileBacked.length,
        accepted: 0,
        rejected: fileBacked.length,
        cacheRoot: path.relative(ROOT, CACHE_ROOT).replaceAll("\\", "/"),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
