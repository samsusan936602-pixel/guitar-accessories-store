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
);
const EVIDENCE_CACHE = path.join(
  ROOT,
  ".agent-runtime",
  "product-media-audit-cache",
  "official-audit",
  "evidence-images",
);
const ACQUIRED_AT = new Date().toISOString();

const JADE_BASE = "https://www.jademcaustralia.com.au";
const JADE_MEDIA = `${JADE_BASE}/pages/media-resources-for-retailers`;
const JADE_ROBOTS = `${JADE_BASE}/robots.txt`;
const JADE_SITEMAP =
  `${JADE_BASE}/sitemap_products_1.xml?from=344447877149&to=8885261402302`;

const jadeRightsQuote =
  "This page will be a great resource for retailers of Jade MC Australia's products. We want to make it easy for you to sell our products online. Each item below has: High quality images (right click on the image and select 'save image as') ... current RRP & SKU.";

const sources = [
  {
    id: "jade-mc-australia",
    supplier: "Jade MC Australia",
    categories: [
      "guitar-strings",
      "picks",
      "capos",
      "metronomes",
      "cases-storage",
    ],
    rightsUrl: JADE_MEDIA,
    rightsQuote: jadeRightsQuote,
    status: "candidate-license",
    rationale:
      "Public retailer media page expressly supplies high-quality images and catalog data to help retailers sell products online.",
    robotsUrl: JADE_ROBOTS,
  },
  {
    id: "g7th",
    supplier: "G7th",
    categories: ["capos", "cases-storage"],
    rightsUrl: "https://www.g7th.com/introduction",
    rightsQuote:
      "Most of these have clipping paths to make the transfer to your own catalogues and websites simple.",
    status: "candidate-license",
    rationale:
      "Public dealer knowledge base expressly describes transferring downloadable product images into catalogues and websites.",
    robotsUrl: "https://www.g7th.com/robots.txt",
  },
  {
    id: "roland-boss",
    supplier: "Roland / BOSS",
    categories: ["metronomes"],
    rightsUrl:
      "https://www.roland.com/jp/company/press_releases/lisence_agreement/lisence_agreement/",
    rightsQuote:
      "当社製品を紹介する目的で、ウェブサイト、SNS、出版物等に掲載することができます。",
    status: "candidate-license",
    rationale:
      "Japanese press-image agreement allows supplied images to be published for the purpose of introducing Roland products; individual download assets still require audit.",
    robotsUrl: "https://www.roland.com/robots.txt",
  },
  {
    id: "daddario",
    supplier: "D'Addario",
    categories: ["guitar-strings", "picks", "capos"],
    rightsUrl: "https://www.daddario.com/en-eu/policies/terms-of-service",
    rightsQuote:
      "You may not use any Company Content for any commercial purpose that has not been approved by Company.",
    status: "rejected-rights",
    rationale: "Public terms do not grant anonymous commercial reuse.",
    robotsUrl: "https://www.daddario.com/robots.txt",
  },
  {
    id: "dr-strings",
    supplier: "DR Strings",
    categories: ["guitar-strings"],
    rightsUrl: "https://www.drstrings.com/terms-of-use",
    rightsQuote:
      "The Site and the Content are provided solely for personal, noncommercial use.",
    status: "rejected-rights",
    rationale: "Personal/noncommercial limitation conflicts with catalog use.",
    robotsUrl: "https://www.drstrings.com/robots.txt",
  },
  {
    id: "elixir",
    supplier: "Elixir Strings",
    categories: ["guitar-strings"],
    rightsUrl: "https://elixirstrings.com/terms-of-use",
    rightsQuote:
      "Any photo usage should be approved by Elixir Brand Team.",
    status: "needs-auth",
    rationale: "Photo use requires brand-team approval.",
    robotsUrl: "https://elixirstrings.com/robots.txt",
  },
  {
    id: "jim-dunlop",
    supplier: "Jim Dunlop",
    categories: ["guitar-strings", "picks", "capos"],
    rightsUrl: "https://www.jimdunlop.com/legal/",
    rightsQuote:
      "The content of this site is provided for personal and noncommercial use only.",
    status: "rejected-rights",
    rationale: "Personal/noncommercial limitation conflicts with catalog use.",
    robotsUrl: "https://www.jimdunlop.com/robots.txt",
  },
  {
    id: "martin",
    supplier: "C. F. Martin",
    categories: ["guitar-strings", "picks", "capos", "cases-storage"],
    rightsUrl:
      "https://www.martinguitar.com/customer-service-2/website-policies.html",
    rightsQuote:
      "No material from this website may be copied, reproduced, republished, uploaded, posted, transmitted, or distributed in any way without our express written permission.",
    status: "rejected-rights",
    rationale: "Express written permission is required.",
    robotsUrl: "https://www.martinguitar.com/robots.txt",
  },
  {
    id: "ritter",
    supplier: "Ritter",
    categories: ["cases-storage"],
    rightsUrl: "https://www.ritter-bags.com/privacy-policy/",
    rightsQuote:
      "The content and works created by the site operators on these pages are subject to copyright.",
    status: "rejected-rights",
    rationale: "No anonymous commercial image-use grant was found.",
    robotsUrl: "https://www.ritter-bags.com/robots.txt",
  },
  {
    id: "gator",
    supplier: "Gator Cases",
    categories: ["cases-storage"],
    rightsUrl: "https://shop.gatorco.com/terms-conditions/",
    rightsQuote:
      "Materials on this website may not be copied, reproduced, modified, published, uploaded, posted, transmitted, or distributed without prior written permission.",
    status: "needs-auth",
    rationale:
      "A public download page exists, but the terms retain a prior-written-permission requirement.",
    robotsUrl: "https://gatorco.com/robots.txt",
  },
  {
    id: "korg",
    supplier: "Korg",
    categories: ["metronomes"],
    rightsUrl: "https://static.korgusa.com/terms-of-use.html",
    rightsQuote:
      "Korg grants you permission to view this website and to print individual pages from this website for your own personal, noncommercial use.",
    status: "rejected-rights",
    rationale: "Personal/noncommercial limitation conflicts with catalog use.",
    robotsUrl: "https://www.korg.com/robots.txt",
  },
  {
    id: "adam-hall-gravity",
    supplier: "Adam Hall / Gravity",
    categories: ["cases-storage"],
    rightsUrl:
      "https://cdn-shop.adamhall.com/media/pdf/Nutzungsrechtserkla-rung_DE.pdf",
    rightsQuote:
      "The supplied data may be used for internal production and advertising purposes.",
    status: "needs-auth",
    rationale:
      "The usage declaration is a counterparty form requiring execution; it is not an anonymous public grant.",
    robotsUrl: "https://www.adamhall.com/robots.txt",
  },
  {
    id: "seiko",
    supplier: "Seiko Instruments",
    categories: ["metronomes"],
    rightsUrl: "https://music.sii.co.jp/en/",
    rightsQuote: null,
    status: "rejected-no-grant",
    rationale:
      "Official product pages were found, but no explicit commercial product-image reuse grant was found.",
    robotsUrl: "https://music.sii.co.jp/robots.txt",
  },
  {
    id: "ernie-ball",
    supplier: "Ernie Ball",
    categories: ["guitar-strings", "picks", "capos"],
    rightsUrl: "https://www.ernieball.com/terms",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No anonymous public commercial product-image grant was found.",
    robotsUrl: "https://www.ernieball.com/robots.txt",
  },
  {
    id: "rombo",
    supplier: "Rombo Picks",
    categories: ["picks"],
    rightsUrl: "https://rombopicks.com/pages/about-us",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "Public product photography is visible, but no explicit commercial syndication grant was found.",
    robotsUrl: "https://rombopicks.com/robots.txt",
  },
  {
    id: "gravity-picks",
    supplier: "Gravity Picks",
    categories: ["picks"],
    rightsUrl: "https://www.gravitypicks.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "Public product photography is visible, but no explicit commercial syndication grant was found.",
    robotsUrl: "https://www.gravitypicks.com/robots.txt",
  },
  {
    id: "shubb",
    supplier: "Shubb",
    categories: ["capos"],
    rightsUrl: "https://shubb.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "Official products are public, but no explicit commercial product-image reuse grant was found.",
    robotsUrl: "https://shubb.com/robots.txt",
  },
  {
    id: "kyser",
    supplier: "Kyser",
    categories: ["capos"],
    rightsUrl: "https://kysermusical.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "Official products are public, but no explicit commercial product-image reuse grant was found.",
    robotsUrl: "https://kysermusical.com/robots.txt",
  },
  {
    id: "fender",
    supplier: "Fender",
    categories: ["guitar-strings", "picks", "capos", "cases-storage"],
    rightsUrl: "https://www.fender.com/en-US/terms-of-use.html",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "Dealer/supplier provisions depend on a separate agreement and do not establish anonymous reuse rights.",
    robotsUrl: "https://www.fender.com/robots.txt",
  },
  {
    id: "kidsviolins",
    supplier: "KidsViolins",
    categories: ["metronomes", "cases-storage"],
    rightsUrl: "https://www.kidsviolins.com/dealer/",
    rightsQuote: "A valid Tax ID is required to participate in our dealer program.",
    status: "needs-auth",
    rationale:
      "Dealer resources are conditional on qualification and participation.",
    robotsUrl: "https://www.kidsviolins.com/robots.txt",
  },
  {
    id: "on-stage",
    supplier: "On-Stage",
    categories: ["capos", "metronomes", "cases-storage"],
    rightsUrl: "https://on-stage.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://on-stage.com/robots.txt",
  },
  {
    id: "tkl",
    supplier: "TKL",
    categories: ["cases-storage"],
    rightsUrl: "https://www.tkl.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://www.tkl.com/robots.txt",
  },
  {
    id: "levys",
    supplier: "Levy's Leathers",
    categories: ["cases-storage"],
    rightsUrl: "https://levysleathers.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://levysleathers.com/robots.txt",
  },
  {
    id: "mono",
    supplier: "MONO",
    categories: ["cases-storage"],
    rightsUrl: "https://monocreators.com/pages/terms-conditions",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://monocreators.com/robots.txt",
  },
  {
    id: "hercules",
    supplier: "Hercules Stands",
    categories: ["cases-storage"],
    rightsUrl: "https://herculesstands.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://herculesstands.com/robots.txt",
  },
  {
    id: "grover-allman",
    supplier: "Grover Allman",
    categories: ["picks"],
    rightsUrl: "https://www.groverallman.com.au/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://www.groverallman.com.au/robots.txt",
  },
  {
    id: "clayton",
    supplier: "Steve Clayton",
    categories: ["picks"],
    rightsUrl: "https://steveclayton.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://steveclayton.com/robots.txt",
  },
  {
    id: "wittner",
    supplier: "Wittner",
    categories: ["metronomes"],
    rightsUrl: "https://wittner-gmbh.de/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://wittner-gmbh.de/robots.txt",
  },
  {
    id: "tama",
    supplier: "TAMA",
    categories: ["metronomes"],
    rightsUrl: "https://www.tama.com/",
    rightsQuote: null,
    status: "needs-auth",
    rationale:
      "No explicit anonymous commercial product-image reuse grant was found.",
    robotsUrl: "https://www.tama.com/robots.txt",
  },
];

function decodeXml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&apos;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);
}

function categoryFor(title) {
  if (
    /(?:acoustic|electric|classical|bass|12-string).*guitar strings|guitar strings/i.test(
      title,
    )
  ) {
    return "guitar-strings";
  }
  if (
    /(?:guitar picks|finger picks|thumb picks|metal picks)/i.test(title) &&
    !/(holder|pickup)/i.test(title)
  ) {
    return "picks";
  }
  if (/capo/i.test(title)) return "capos";
  if (/metronome/i.test(title)) return "metronomes";
  if (
    /(?:guitar|bass).*(?:\bcase\b|\bgig bag\b|\bstand\b|\bhanger\b)|(?:\bcase\b|\bgig bag\b|\bstand\b|\bhanger\b).*(?:guitar|bass)/i.test(
      title,
    )
  ) {
    return "cases-storage";
  }
  return null;
}

async function fetchText(url) {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      finalUrl: response.url,
      text,
    };
  } catch (error) {
    return {
      ok: false,
      status: null,
      finalUrl: url,
      text: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function fetchBuffer(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function hasJadeProductAccess(robotsText) {
  return (
    /User-agent:\s*\*/i.test(robotsText) &&
    !/Disallow:\s*\/products\//i.test(robotsText)
  );
}

async function makeContactSheet(category, candidates) {
  const selected = candidates.filter((item) => item.category === category);
  if (!selected.length) return null;
  const columns = 4;
  const cellWidth = 360;
  const cellHeight = 320;
  const imageHeight = 250;
  const rows = Math.ceil(selected.length / columns);
  const layers = [];

  for (const [index, item] of selected.entries()) {
    if (!item.localEvidenceImage) continue;
    const left = (index % columns) * cellWidth;
    const top = Math.floor(index / columns) * cellHeight;
    const label = `${item.auditId}\n${item.modelOrSku ?? "SKU unavailable"}`;
    const thumb = await sharp(path.join(ROOT, item.localEvidenceImage))
      .resize(cellWidth - 20, imageHeight - 10, {
        fit: "contain",
        background: "#ffffff",
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 86 })
      .toBuffer();
    layers.push({ input: thumb, left: left + 10, top: top + 10 });
    layers.push({
      input: Buffer.from(
        `<svg width="${cellWidth - 20}" height="55"><rect width="100%" height="100%" fill="white"/><text x="4" y="18" font-family="Arial" font-size="13" fill="#111">${label
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll("\n", '</text><text x="4" y="38" font-family="Arial" font-size="12" fill="#444">')}</text></svg>`,
      ),
      left: left + 10,
      top: top + imageHeight + 2,
    });
  }

  const output = path.join(OUT, `${category}-contact-sheet.jpg`);
  await sharp({
    create: {
      width: columns * cellWidth,
      height: rows * cellHeight,
      channels: 3,
      background: "#eeeeea",
    },
  })
    .composite(layers)
    .jpeg({ quality: 88 })
    .toFile(output);
  return path.relative(ROOT, output).replaceAll("\\", "/");
}

await mkdir(EVIDENCE_CACHE, { recursive: true });

const robotsEvidence = await Promise.all(
  sources.map(async (source) => {
    const result = await fetchText(source.robotsUrl);
    return {
      ...source,
      auditedAt: ACQUIRED_AT,
      robots: {
        url: source.robotsUrl,
        fetchedAt: ACQUIRED_AT,
        httpStatus: result.status,
        sha256: result.text
          ? createHash("sha256").update(result.text).digest("hex")
          : null,
        productPathAllowed:
          source.id === "jade-mc-australia"
            ? hasJadeProductAccess(result.text)
            : null,
        note:
          source.id === "jade-mc-australia"
            ? "Public product/page HTML is not disallowed; transactional and internal paths remain out of scope."
            : "Recorded for source screening only; no product crawl was performed for this source.",
        fetchError: result.error ?? null,
      },
    };
  }),
);
const jadeRobotsLive = await fetchText(JADE_ROBOTS);
const jadeProductPathsAllowed = hasJadeProductAccess(jadeRobotsLive.text);

const sitemap = await fetchText(JADE_SITEMAP);
if (!sitemap.ok) {
  throw new Error(`Unable to fetch Jade product sitemap: ${sitemap.status}`);
}

const entries = [...sitemap.text.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map((match) => {
    const block = match[1];
    const productUrl = block.match(/<loc>(.*?)<\/loc>/)?.[1];
    const title = block.match(/<image:title>([\s\S]*?)<\/image:title>/)?.[1];
    const imageUrl = block.match(/<image:loc>(.*?)<\/image:loc>/)?.[1];
    if (!productUrl || !title || !imageUrl) return null;
    return {
      productUrl: decodeXml(productUrl),
      title: decodeXml(title),
      imageUrl: decodeXml(imageUrl),
    };
  })
  .filter(Boolean)
  .map((entry) => ({ ...entry, category: categoryFor(entry.title) }))
  .filter((entry) => entry.category);

const limits = {
  "guitar-strings": 30,
  picks: 30,
  capos: 40,
  metronomes: 30,
  "cases-storage": 90,
};
const counts = Object.fromEntries(Object.keys(limits).map((key) => [key, 0]));
const selected = entries.filter((entry) => {
  if (counts[entry.category] >= limits[entry.category]) return false;
  counts[entry.category] += 1;
  return true;
});

const candidates = [];
for (const [index, entry] of selected.entries()) {
  const productJson = await fetchText(`${entry.productUrl}.js`);
  let product = null;
  try {
    product = productJson.ok ? JSON.parse(productJson.text) : null;
  } catch {
    product = null;
  }
  const variant = product?.variants?.[0] ?? null;
  const canonicalImage = product?.featured_image
    ? new URL(product.featured_image, entry.productUrl).href
    : entry.imageUrl;
  const buffer = await fetchBuffer(canonicalImage);
  const metadata = await sharp(buffer).metadata();
  const fileExt = metadata.format === "jpeg" ? "jpg" : metadata.format || "bin";
  const auditId = `jade-${String(index + 1).padStart(3, "0")}-${slug(entry.title)}`;
  const evidencePath = path.join(
    EVIDENCE_CACHE,
    `${auditId}.${fileExt}`,
  );
  await writeFile(evidencePath, buffer);

  const longestEdge = Math.max(metadata.width ?? 0, metadata.height ?? 0);
  const resolutionPass = longestEdge >= 1600;
  const concerns = [];
  if (!resolutionPass) {
    concerns.push(
      longestEdge >= 1200
        ? "official-image-1200-1599-concern-not-accepted"
        : "source-longest-edge-below-1200",
    );
  }
  concerns.push("real-photo-authenticity-requires-human-visual-confirmation");

  candidates.push({
    auditId,
    category: entry.category,
    supplier: "Jade MC Australia",
    brand: entry.title.split(" ")[0],
    productName: entry.title,
    modelOrSku: variant?.sku || null,
    procurementEvidence: {
      officialProductUrl: entry.productUrl,
      availability: variant?.available ?? product?.available ?? null,
      priceCents: variant?.price ?? product?.price ?? null,
      currency: "AUD",
      capturedAt: ACQUIRED_AT,
      evidence:
        "Official public product JSON supplies product title, SKU/variant, availability, price, and image.",
    },
    imageEvidence: {
      sourceUrl: canonicalImage,
      capturedAt: ACQUIRED_AT,
      width: metadata.width ?? null,
      height: metadata.height ?? null,
      longestEdge,
      format: metadata.format ?? null,
      bytes: buffer.length,
      sha256: createHash("sha256").update(buffer).digest("hex"),
      animated: metadata.pages ? metadata.pages > 1 : false,
    },
    rightsEvidence: {
      url: JADE_MEDIA,
      capturedAt: ACQUIRED_AT,
      exactQuote: jadeRightsQuote,
      assessment:
        "Commercial retailer catalog syndication language is explicit for the high-quality product images.",
    },
    robotsEvidence: {
      url: JADE_ROBOTS,
      capturedAt: ACQUIRED_AT,
      productPathAllowed: jadeProductPathsAllowed,
      note:
        "Only public sitemap, product HTML/JSON, and CDN image paths were read; no checkout, account, token, or disallowed internal endpoint was accessed.",
    },
    realPhotoEvidence: {
      status: "pending-human-review",
      note:
        "Encoded raster metadata alone cannot prove camera origin. The contact sheet must be reviewed; ambiguous render-like assets are rejected.",
    },
    localEvidenceImage: path
      .relative(ROOT, evidencePath)
      .replaceAll("\\", "/"),
    decision: "rejected",
    rejectionReasons: concerns,
  });
  process.stdout.write(
    `\rAudited ${index + 1}/${selected.length} official Jade candidates`,
  );
}
process.stdout.write("\n");

const candidatesByImageHash = Map.groupBy(
  candidates,
  (candidate) => candidate.imageEvidence.sha256,
);
for (const sameImageCandidates of candidatesByImageHash.values()) {
  const distinctSkus = new Set(
    sameImageCandidates.map((candidate) => candidate.modelOrSku),
  );
  if (distinctSkus.size <= 1) continue;
  for (const candidate of sameImageCandidates) {
    candidate.rejectionReasons.push(
      "same-source-image-reused-for-multiple-distinct-skus",
    );
  }
}

const categories = Object.keys(limits);
const contactSheets = {};
for (const category of categories) {
  contactSheets[category] = await makeContactSheet(category, candidates);
}

const accepted = candidates.filter((item) => item.decision === "accepted");
const rejected = candidates.filter((item) => item.decision !== "accepted");
const categorySummary = Object.fromEntries(
  categories.map((category) => [
    category,
    {
      auditedCandidates: candidates.filter((item) => item.category === category)
        .length,
      accepted: accepted.filter((item) => item.category === category).length,
      rejected: rejected.filter((item) => item.category === category).length,
      distinctAuditedSources: sources.filter((source) =>
        source.categories.includes(category),
      ).length,
      acceptedShortfallFrom20: Math.max(
        0,
        20 - accepted.filter((item) => item.category === category).length,
      ),
    },
  ]),
);
const gatePassed =
  accepted.length >= 101 &&
  categories.every(
    (category) =>
      accepted.filter((item) => item.category === category).length >= 20,
  );

const audit = {
  schemaVersion: 1,
  generatedAt: ACQUIRED_AT,
  status: gatePassed ? "READY_FOR_IMPORT" : "BLOCKED",
  policy: {
    minimumAcceptedTotal: 101,
    minimumAcceptedPerCategory: 20,
    minimumSourceLongestEdge: 1600,
    official1200To1599: "concern-not-accepted",
    realPhotoOnly: true,
    prohibited:
      "AI, render, illustration, placeholder, watermark removal, and one-image-multiple-products",
    transformLimit:
      "mechanical orientation, resize, pad, and format conversion only",
  },
  acquisition: {
    officialSourcesAudited: sources.length,
    jadeOfficialProductsInSitemap: entries.length,
    candidatesAudited: candidates.length,
    accepted: accepted.length,
    rejected: rejected.length,
    categorySummary,
  },
  blocker:
    gatePassed
      ? null
      : "No candidate is promoted until a human reviewer can prove that the official raster is real photography rather than a render. The official catalog also has fewer than 20 standalone metronome candidates. Import is forbidden.",
  contactSheets,
};

await Promise.all([
  writeFile(
    path.join(OUT, "source-audit.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: ACQUIRED_AT,
        sources: robotsEvidence,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(OUT, "candidates.json"),
    `${JSON.stringify({ ...audit, candidates }, null, 2)}\n`,
  ),
  writeFile(
    path.join(OUT, "accepted-manifest.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: ACQUIRED_AT,
        gatePassed,
        candidates: accepted,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(OUT, "rejected-manifest.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: ACQUIRED_AT,
        candidates: rejected,
      },
      null,
      2,
    )}\n`,
  ),
  writeFile(
    path.join(OUT, "audit-summary.json"),
    `${JSON.stringify(audit, null, 2)}\n`,
  ),
]);

console.log(JSON.stringify(audit, null, 2));
