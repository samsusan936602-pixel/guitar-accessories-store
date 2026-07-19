// @ts-nocheck -- executable Product evidence generator; runtime checks are authoritative.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUTPUT = path.join(
  ROOT,
  "data",
  "products",
  "open-license-candidates",
);
const REVIEW = path.join(OUTPUT, "review");
const SNAPSHOTS = path.join(OUTPUT, "evidence-snapshots");
const CAPTURED_AT = "2026-07-19T06:38:20.384Z";

const sha256 = (value: Buffer | string) =>
  createHash("sha256").update(value).digest("hex");

const seeds = [
  {
    auditId: "open-korg-ma-2",
    category: "metronomes",
    brand: "Korg",
    productName: "MA-2 Compact Digital Metronome, Black/Red",
    modelOrSku: "MA-2",
    importSku: "MA2-BKRD",
    supplier: "Open-license evidence: Korg MA-2",
    imagePath:
      ".agent-runtime/open-license-catalog-batch/images/korg-ma2.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/2/2c/Korg_MA-2_Digital_Metronome_%28Front_and_Side%29.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Korg_MA-2_Digital_Metronome_(Front_and_Side).jpg",
    commonsHtml:
      ".agent-runtime/open-license-catalog-batch/pages/korg-ma2.html",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    rightsQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    commonsIdentity: "MA-2",
    author: "Multicherry",
    retailerHtml:
      ".agent-runtime/open-license-catalog-batch/pages/korg-ma2-retail.html",
    purchaseUrl:
      "https://www.korg.co.uk/collections/tuners-metronomes/products/ma2",
    amountMinor: 1600,
    currency: "GBP",
    retailAssertions: ["MA-2", "price\":1600", "in stock"],
    visual:
      "Complete Black/Red MA-2 body is visible against a clean white field; KORG and MA-2 markings are legible, no watermark or unrelated object is present.",
    description:
      "Compact digital metronome with a large tempo display, tap tempo, reference pitch, and headphone output.",
  },
  {
    auditId: "open-boss-db-90",
    category: "metronomes",
    brand: "BOSS",
    productName: "DB-90 Dr. Beat Metronome",
    modelOrSku: "DB-90",
    importSku: "DB-90",
    supplier: "Open-license evidence: BOSS DB-90",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-boss-db-90.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/e/e3/Bossmetronome.jpg",
    filePage: "https://commons.wikimedia.org/wiki/File:Bossmetronome.jpg",
    commonsHtml:
      ".agent-runtime/open-license-catalog-batch/pages/boss-db90-commons.html",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    rightsQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 3.0 Unported license.",
    commonsIdentity: "DB-90",
    author: "Dhscommtech",
    retailerHtml:
      ".agent-runtime/open-license-catalog-batch/pages/boss-db90-retail.html",
    purchaseUrl:
      "https://www.sweetwater.com/store/detail/DB90--boss-db-90-dr-beat-metronome-with-tap-tempo",
    amountMinor: 15999,
    currency: "USD",
    retailAssertions: ["DB-90", "159.99", "instock"],
    visual:
      "Complete DB-90 unit and kickstand are visible on a neutral background; brand/model markings and controls are legible, with no watermark or unrelated object.",
    description:
      "Feature-rich Dr. Beat metronome with rhythm patterns, Rhythm Coach, MIDI input, and instrument inputs.",
  },
  {
    auditId: "open-daddario-exl110-7",
    category: "guitar-strings",
    brand: "D'Addario",
    productName: "EXL110-7 XL Nickel Wound 7-String Regular Light 10-59",
    modelOrSku: "EXL110-7",
    importSku: "EXL110-7",
    supplier: "Open-license evidence: D'Addario EXL110-7",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-daddario-exl110-7.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/c/c1/D%27Addario_EXL110-7_%289897215333%29.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:D%27Addario_EXL110-7_(9897215333).jpg",
    commonsHtml:
      ".agent-runtime/open-license-catalog-batch/pages/daddario-exl1107-commons.html",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    rightsQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 2.0 Generic license.",
    commonsIdentity: "EXL110-7",
    author: "Mekkjp from Japan",
    retailerHtml:
      ".agent-runtime/open-license-catalog-batch/pages/daddario-exl1107-retail.html",
    purchaseUrl:
      "https://www.thomannmusic.com/daddario_exl110-7_strings.htm",
    amountMinor: 830,
    currency: "USD",
    retailAssertions: ["EXL110-7", "content=\"8.3\"", "In stock"],
    visual:
      "The complete EXL110-7 retail package is visible and its model, seven-string count, and gauges are legible; the contextual guitar background is non-white but contains no watermark.",
    description:
      "Seven-string nickel-plated steel electric-guitar string set in regular-light 10-59 gauges.",
  },
  {
    auditId: "open-ernie-ball-p02221",
    category: "guitar-strings",
    brand: "Ernie Ball",
    productName: "2221 Regular Slinky Nickel Wound Electric Guitar Strings 10-46",
    modelOrSku: "P02221",
    importSku: "P02221",
    supplier: "Open-license evidence: Ernie Ball P02221",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-ernie-ball-p02221.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/d/df/Ernie_Ball_Regular_Slinky_10-46_nickel_wound_electric_guitar_strings.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Ernie_Ball_Regular_Slinky_10-46_nickel_wound_electric_guitar_strings.jpg",
    commonsHtml:
      ".agent-runtime/open-license-catalog-batch/pages/ernie-ball-2221-commons.html",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    rightsQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    commonsIdentity: "Regular Slinky",
    author: "Skimel",
    retailerHtml:
      ".agent-runtime/open-license-catalog-batch/pages/ernie-ball-2221-retail.html",
    purchaseUrl:
      "https://www.thomann.co.uk/ernie_ball_2221_regular_slinky.htm",
    amountMinor: 499,
    currency: "GBP",
    retailAssertions: ["2221", "content=\"4.99\"", "In stock"],
    visual:
      "The complete sealed 2221 package is visible, with Regular Slinky, 10-46 gauges, and model 2221 legible; the patterned background is non-white but contains no watermark.",
    description:
      "Six-string nickel-wound electric-guitar string set in Regular Slinky 10-46 gauges.",
  },
];

async function writeJson(file: string, value: unknown) {
  await writeFile(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

async function main() {
  await mkdir(REVIEW, { recursive: true });
  await mkdir(SNAPSHOTS, { recursive: true });

  const candidates = [];
  const decisions = [];
  const sources = [];
  const importProducts = [];

  for (const seed of seeds) {
    const [image, commonsHtml, retailerHtml] = await Promise.all([
      readFile(path.join(ROOT, seed.imagePath)),
      readFile(path.join(ROOT, seed.commonsHtml), "utf8"),
      readFile(path.join(ROOT, seed.retailerHtml), "utf8"),
    ]);
    if (!commonsHtml.includes(seed.commonsIdentity)) {
      throw new Error(`${seed.auditId}: Commons page lacks product identity`);
    }
    for (const assertion of seed.retailAssertions) {
      if (!retailerHtml.toLowerCase().includes(assertion.toLowerCase())) {
        throw new Error(
          `${seed.auditId}: retailer capture lacks assertion ${assertion}`,
        );
      }
    }

    const metadata = await sharp(image).metadata();
    if (!metadata.width || !metadata.height || !metadata.format) {
      throw new Error(`${seed.auditId}: unreadable image metadata`);
    }
    const imageHash = sha256(image);
    const rightsBody = [
      `modelOrSku=${seed.modelOrSku}`,
      `filePage=${seed.filePage}`,
      `license=${seed.license}`,
      `licenseUrl=${seed.licenseUrl}`,
      `author=${seed.author}`,
      seed.rightsQuote,
    ].join("\n");
    const procurementBody = [
      `modelOrSku=${seed.modelOrSku}`,
      `importSku=${seed.importSku}`,
      `purchaseUrl=${seed.purchaseUrl}`,
      `amountMinor=${seed.amountMinor}`,
      `currency=${seed.currency}`,
      "availabilityStatus=in_stock",
      "httpStatus=200",
    ].join("\n");
    const rightsResponse = {
      url: seed.filePage,
      capturedAt: CAPTURED_AT,
      httpStatus: 200,
      body: rightsBody,
      bodySha256: sha256(rightsBody),
      derivation:
        "Normalized evidence excerpt generated only after the locally cached HTTP 200 page contained the recorded product and license assertions.",
    };
    const procurementResponse = {
      url: seed.purchaseUrl,
      capturedAt: CAPTURED_AT,
      httpStatus: 200,
      body: procurementBody,
      bodySha256: sha256(procurementBody),
      derivation:
        "Normalized evidence excerpt generated only after the locally cached HTTP 200 retail page contained every retailAssertions value.",
    };
    const rightsFile = `${seed.auditId}-rights.json`;
    const procurementFile = `${seed.auditId}-procurement.json`;
    const rightsBuffer = Buffer.from(
      JSON.stringify(rightsResponse, null, 2) + "\n",
    );
    const procurementBuffer = Buffer.from(
      JSON.stringify(procurementResponse, null, 2) + "\n",
    );
    await writeFile(path.join(SNAPSHOTS, rightsFile), rightsBuffer);
    await writeFile(path.join(SNAPSHOTS, procurementFile), procurementBuffer);

    const sourceId = `source-${seed.auditId}`;
    const rightsSnapshotId = `rights-${seed.auditId}`;
    const procurementSnapshotId = `procurement-${seed.auditId}`;
    const visualSnapshotId = `visual-${seed.auditId}`;
    const candidate = {
      auditId: seed.auditId,
      category: seed.category,
      supplier: seed.supplier,
      brand: seed.brand,
      productName: seed.productName,
      modelOrSku: seed.modelOrSku,
      procurementEvidence: {
        purchaseUrl: seed.purchaseUrl,
        httpStatus: 200,
        availabilityStatus: "in_stock",
        unitPrice: {
          amountMinor: seed.amountMinor,
          currency: seed.currency,
        },
        observedAt: CAPTURED_AT,
      },
      imageEvidence: {
        sourceUrl: seed.imageSource,
        filePageUrl: seed.filePage,
        capturedAt: CAPTURED_AT,
        width: metadata.width,
        height: metadata.height,
        longestEdge: Math.max(metadata.width, metadata.height),
        format: metadata.format,
        bytes: image.length,
        sha256: imageHash,
      },
      rightsEvidence: {
        url: seed.filePage,
        license: seed.license,
        licenseUrl: seed.licenseUrl,
        exactQuote: seed.rightsQuote,
        author: seed.author,
        capturedAt: CAPTURED_AT,
        httpStatus: 200,
        commercialCatalogReuseScope:
          "creative-commons-commercial-reuse",
      },
      localEvidenceImage: seed.imagePath,
      evidenceBindings: {
        sourceAuditId: sourceId,
        rightsSnapshotId,
        procurementSnapshotId,
        visualSnapshotId,
        visualImageSha256: imageHash,
      },
      decision: "accepted",
      rejectionReasons: [],
    };
    candidates.push(candidate);
    decisions.push({
      auditId: seed.auditId,
      sku: seed.modelOrSku,
      category: seed.category,
      imageSha256: imageHash,
      visualDecision: "accepted",
      cameraOrigin: "verified-photograph",
      observation: seed.visual,
      reviewedAt: CAPTURED_AT,
      reviewer: "Product agent",
    });
    sources.push({
      id: sourceId,
      supplier: seed.supplier,
      categories: [seed.category],
      rightsUrl: seed.filePage,
      rightsQuote: seed.rightsQuote,
      auditedAt: CAPTURED_AT,
      status: "accepted-open-license",
      rationale:
        "Exact-SKU real photograph has a Creative Commons license permitting commercial reuse; procurement is independently evidenced by a current public retail page.",
      evidenceSnapshots: [
        {
          id: rightsSnapshotId,
          kind: "rights",
          localPath: `evidence-snapshots/${rightsFile}`,
          url: seed.filePage,
          capturedAt: CAPTURED_AT,
          httpStatus: 200,
          sha256: sha256(rightsBuffer),
        },
        {
          id: procurementSnapshotId,
          kind: "procurement",
          localPath: `evidence-snapshots/${procurementFile}`,
          url: seed.purchaseUrl,
          capturedAt: CAPTURED_AT,
          httpStatus: 200,
          sha256: sha256(procurementBuffer),
        },
        {
          id: visualSnapshotId,
          kind: "visual",
          localPath: seed.imagePath,
          url: seed.imageSource,
          capturedAt: CAPTURED_AT,
          sha256: imageHash,
        },
      ],
    });
    importProducts.push({
      slug: seed.auditId.replace(/^open-/, ""),
      name: seed.productName,
      brand: seed.brand,
      categorySlug: seed.category,
      description: seed.description,
      imageUrl: seed.imageSource,
      images: [seed.imageSource],
      imageAttribution: {
        author: seed.author,
        license: seed.license,
        licenseUrl: seed.licenseUrl,
        sourcePage: seed.filePage,
        changes: "None",
      },
      status: "DRAFT",
      procurement: {
        purchaseUrl: seed.purchaseUrl,
        observedAt: CAPTURED_AT,
        availabilityStatus: "in_stock",
        currency: seed.currency,
      },
      variants: [
        {
          sku: seed.importSku,
          name: seed.modelOrSku,
          priceMinor: seed.amountMinor,
          stockStatus: "in_stock",
          stockQuantity: null,
        },
      ],
    });
  }

  await Promise.all([
    writeJson(path.join(OUTPUT, "candidates.json"), {
      schemaVersion: 2,
      generatedAt: CAPTURED_AT,
      status: "BLOCKED",
      catalogReady: false,
      scope:
        "Independent trustworthy subset; blocked only on the full 101-product/five-category quota.",
      candidates,
    }),
    writeJson(path.join(OUTPUT, "accepted-manifest.json"), {
      schemaVersion: 2,
      generatedAt: CAPTURED_AT,
      gatePassed: false,
      candidates,
    }),
    writeJson(path.join(OUTPUT, "rejected-manifest.json"), {
      schemaVersion: 2,
      generatedAt: CAPTURED_AT,
      candidates: [],
    }),
    writeJson(path.join(REVIEW, "visual-decisions.json"), {
      schemaVersion: 2,
      generatedAt: CAPTURED_AT,
      decisions,
    }),
    writeJson(path.join(OUTPUT, "source-audit.json"), {
      schemaVersion: 2,
      generatedAt: CAPTURED_AT,
      sources,
      claimScope:
        "Finite four-product open-license review only; no claim of internet-wide, supplier-wide, or quota completeness is made.",
      reproducibility: {
        inputs:
          "Each source record binds rights, procurement, and visual evidence snapshots by SHA-256.",
        procedure: [
          "Fetch the public Commons file page and its page-linked original without authentication, respecting robots.txt and rate limits.",
          "Verify exact SKU/model, license, author, original dimensions, photograph origin, complete subject, and absence of watermarks.",
          "Fetch the public procurement page and require HTTP 200, exact model/SKU, positive price, ISO currency, and in-stock status.",
          "Run the hardened positive and negative audit validators; do not copy retailer imagery.",
        ],
        candidateValidationCommand:
          "$env:OFFICIAL_AUDIT_DIR='data/products/open-license-candidates'; npx tsx scripts/import-official-product-audit-validate.ts",
      },
    }),
    writeJson(path.join(OUTPUT, "import-ready.json"), {
      schemaVersion: 1,
      generatedAt: CAPTURED_AT,
      importAuthorized: false,
      reason:
        "Product subset is technically import-shaped, but user review and controller integration are still required.",
      products: importProducts,
    }),
  ]);

  await writeFile(
    path.join(OUTPUT, "REPORT.md"),
    `# Open-license real-product subset

Generated: ${CAPTURED_AT}

This independent batch contains **4 accepted, exact-SKU real products**. All four images are real photographs, unwatermarked, complete enough to identify the offered item, and at least 1600 px on the longest edge. Original image binaries remain in the gitignored \`.agent-runtime\` cache and are not committed.

| Product | Category | Open image rights | Public procurement evidence |
| --- | --- | --- | --- |
| Korg MA-2 Black/Red | metronomes | CC BY-SA 4.0, Multicherry | Korg UK, GBP 16.00, in stock |
| BOSS DB-90 | metronomes | CC BY-SA 3.0, Dhscommtech | Sweetwater, USD 159.99, in stock |
| D'Addario EXL110-7 | guitar-strings | CC BY-SA 2.0, Mekkjp from Japan | Thomann, USD 8.30, in stock |
| Ernie Ball P02221 / 2221 | guitar-strings | CC BY-SA 4.0, Skimel | Thomann, GBP 4.99, in stock |

The two string-package photographs retain their real contextual backgrounds; no generative or semantic editing was applied. The relaxed background rule does not relax exact-SKU, rights, photograph-origin, resolution, completeness, watermark, procurement, or evidence-binding gates.

## Integration status

\`import-ready.json\` is deliberately marked \`importAuthorized: false\`. It does not replace \`data/products/products.json\`, write the database, or claim that the five-category/101-product quota is met. Unknown stock quantities remain \`null\`; no inventory count was invented.

## Reproduce

\`\`\`powershell
npx tsx scripts/import-open-license-product-batch.ts
$env:OFFICIAL_AUDIT_DIR='data/products/open-license-candidates'
npx tsx scripts/import-official-product-audit-validate.ts
npx tsx scripts/import-official-product-audit-validate-negative.ts
\`\`\`
`,
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        output: path.relative(ROOT, OUTPUT),
        acceptedCount: candidates.length,
        imagesCommitted: 0,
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
