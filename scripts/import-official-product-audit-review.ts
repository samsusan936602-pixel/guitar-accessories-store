// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const AUDIT_DIR = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const REVIEW_DIR = path.join(AUDIT_DIR, "review");
const categories = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];

await mkdir(REVIEW_DIR, { recursive: true });
const audit = JSON.parse(
  await readFile(path.join(AUDIT_DIR, "candidates.json"), "utf8"),
);

function xml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

for (const category of categories) {
  const candidates = audit.candidates.filter(
    (candidate) => candidate.category === category,
  );
  const columns = 4;
  const cellWidth = 420;
  const cellHeight = 370;
  const imageHeight = 280;
  const rows = Math.ceil(candidates.length / columns);
  const layers = [];

  for (const [index, candidate] of candidates.entries()) {
    const left = (index % columns) * cellWidth;
    const top = Math.floor(index / columns) * cellHeight;
    const source = path.join(ROOT, candidate.localEvidenceImage);
    const thumb = await sharp(source)
      .resize(cellWidth - 20, imageHeight - 10, {
        fit: "contain",
        background: "#ffffff",
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90 })
      .toBuffer();
    const shortId = candidate.auditId.match(/^jade-\d{3}/)?.[0] ??
      candidate.auditId;
    const dimensions =
      `${candidate.imageEvidence.width}×${candidate.imageEvidence.height}` +
      ` ${candidate.imageEvidence.format}`;
    const label = Buffer.from(
      `<svg width="${cellWidth - 20}" height="72">
        <rect width="100%" height="100%" fill="white"/>
        <text x="4" y="18" font-family="Arial" font-weight="bold" font-size="15" fill="#111">${xml(shortId)} · ${xml(candidate.modelOrSku ?? "NO-SKU")}</text>
        <text x="4" y="40" font-family="Arial" font-size="14" fill="${candidate.imageEvidence.longestEdge >= 1600 ? "#136f35" : "#a33b20"}">${xml(dimensions)} · longest ${candidate.imageEvidence.longestEdge}</text>
        <text x="4" y="62" font-family="Arial" font-size="12" fill="#444">${xml(candidate.productName.slice(0, 55))}</text>
      </svg>`,
    );
    layers.push({ input: thumb, left: left + 10, top: top + 10 });
    layers.push({
      input: label,
      left: left + 10,
      top: top + imageHeight + 4,
    });
  }

  await sharp({
    create: {
      width: columns * cellWidth,
      height: rows * cellHeight,
      channels: 3,
      background: "#ecece7",
    },
  })
    .composite(layers)
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
    .toFile(path.join(REVIEW_DIR, `${category}-contact-sheet.jpg`));
}

const visualDecisions = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  instructions: {
    accepted:
      "Mark accepted only when camera-origin evidence is visually clear, the official longest edge is >=1600, the image uniquely matches the exact SKU, and rights/robots/procurement gates pass.",
    rejected:
      "Reject AI, render, illustration, placeholder, ambiguous camera origin, repeated image for distinct SKUs, or source longest edge <1600.",
    allowedPack:
      "A photographed assorted/multi-pack is allowed when the complete photographed pack is the exact procurable SKU; never split one mixed image into single-pick SKUs.",
  },
  decisions: audit.candidates.map((candidate) => ({
    auditId: candidate.auditId,
    sku: candidate.modelOrSku,
    category: candidate.category,
    dimensions:
      `${candidate.imageEvidence.width}x${candidate.imageEvidence.height}`,
    resolutionGate: candidate.imageEvidence.longestEdge >= 1600
      ? "pass"
      : "fail",
    visualDecision: "pending",
    visualEvidence: null,
    reviewer: null,
  })),
};
await writeFile(
  path.join(REVIEW_DIR, "visual-decisions.json"),
  `${JSON.stringify(visualDecisions, null, 2)}\n`,
);

console.log(
  JSON.stringify(
    {
      reviewDir: REVIEW_DIR,
      contactSheets: categories.map((category) =>
        path.join(REVIEW_DIR, `${category}-contact-sheet.jpg`)
      ),
      candidateCount: audit.candidates.length,
    },
    null,
    2,
  ),
);
