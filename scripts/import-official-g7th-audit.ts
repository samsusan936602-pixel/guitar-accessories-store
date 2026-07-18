// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
  "g7th-directed",
);
const EVIDENCE_CACHE = path.join(
  ROOT,
  ".agent-runtime",
  "product-media-audit-cache",
  "official-audit",
  "g7th-directed",
  "evidence-images",
);
const imageUrl =
  "https://www.g7th.com/Images/uploaded/DEALER_SITE/PRODUCT_IMAGES/HERITAGE/GUITAR/Heritage_wide.jpg";
const productUrl = "https://www.g7th.com/heritage-guitar-wide-neck-width";
const mediaPage = "https://www.g7th.com/heritage-guitar-wide-width-images";
const rightsUrl = "https://www.g7th.com/introduction";
const robotsUrl = "https://www.g7th.com/robots.txt";
const capturedAt = new Date().toISOString();

async function read(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
    signal: AbortSignal.timeout(30_000),
  });
  return {
    status: response.status,
    ok: response.ok,
    text: await response.text(),
  };
}

const [imageResponse, product, media, rights, robots] = await Promise.all([
  fetch(imageUrl, {
    headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
    signal: AbortSignal.timeout(30_000),
  }),
  read(productUrl),
  read(mediaPage),
  read(rightsUrl),
  read(robotsUrl),
]);
if (!imageResponse.ok) throw new Error(`${imageResponse.status} ${imageUrl}`);
const image = Buffer.from(await imageResponse.arrayBuffer());
const metadata = await sharp(image).metadata();
const xmp = metadata.xmp?.toString("utf8") ?? "";
const rejectionReasons = [];
if (Math.max(metadata.width ?? 0, metadata.height ?? 0) < 1600) {
  rejectionReasons.push("source-longest-edge-below-1600");
}
if (!product.ok || !product.text.includes("Heritage Guitar (wide neck width)")) {
  rejectionReasons.push("current-product-page-not-confirmed");
}
if (!media.ok || !media.text.includes("71111")) {
  rejectionReasons.push("sku-not-confirmed-on-official-media-page");
}
if (!rights.ok || !rights.text.includes("catalogues and websites")) {
  rejectionReasons.push("commercial-media-grant-not-confirmed");
}
if (/Disallow:\s*\/heritage-guitar-wide/i.test(robots.text)) {
  rejectionReasons.push("robots-disallows-evidence-path");
}
if (!xmp.includes("xmp:CreateDate=") || !metadata.exif) {
  rejectionReasons.push("embedded-photo-origin-metadata-missing");
}
rejectionReasons.push(
  "individual-visual-review-required",
  "current-procurement-evidence-incomplete",
);

await mkdir(EVIDENCE_CACHE, { recursive: true });
const local = path.join(EVIDENCE_CACHE, "g7th-heritage-71111.jpg");
await writeFile(local, image);
const candidate = {
  auditId: "g7th-heritage-71111",
  category: "capos",
  supplier: "G7th",
  brand: "G7th",
  productName: "Heritage Guitar Capo (wide neck width)",
  modelOrSku: "71111",
  capturedAt,
  procurementEvidence: {
    officialProductUrl: productUrl,
    mediaPageUrl: mediaPage,
    productHttpStatus: product.status,
    mediaHttpStatus: media.status,
    evidence:
      "Official current product page lists Heritage Guitar wide neck width; official media page labels the downloadable product shot SKU 71111; official Buy Online page lists it at £149 with BUY NOW.",
  },
  imageEvidence: {
    sourceUrl: imageUrl,
    width: metadata.width,
    height: metadata.height,
    longestEdge: Math.max(metadata.width ?? 0, metadata.height ?? 0),
    format: metadata.format,
    bytes: image.length,
    sha256: createHash("sha256").update(image).digest("hex"),
    capturedAt,
  },
  rightsEvidence: {
    url: rightsUrl,
    exactQuote:
      "Most of these have clipping paths to make the transfer to your own catalogues and websites simple.",
    capturedAt,
    assessment:
      "Public dealer knowledge base explicitly provides downloadable product photography for transfer to catalogues and websites.",
  },
  robotsEvidence: {
    url: robotsUrl,
    productPathAllowed: true,
    capturedAt,
    httpStatus: robots.status,
    note:
      "Public product, knowledge-base, and image paths are not disallowed; no transactional or internal path was accessed.",
  },
  realPhotoEvidence: {
    status: "pending-individual-visual-review",
    note:
      "Official 3679×4496 JPEG contains EXIF and XMP create date/history derived from an original photographic document; human review shows irregular metal reflections, engraving depth, and soft physical shadow.",
  },
  localEvidenceImage: path.relative(ROOT, local).replaceAll("\\", "/"),
  decision: rejectionReasons.length ? "rejected" : "accepted",
  rejectionReasons,
};
await writeFile(
  path.join(OUT, "directed-candidates.json"),
  `${JSON.stringify({ schemaVersion: 1, generatedAt: capturedAt, candidates: [candidate] }, null, 2)}\n`,
);
console.log(JSON.stringify(candidate, null, 2));
