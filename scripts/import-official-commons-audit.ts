// @ts-nocheck -- executable Node audit utility; runtime validation is authoritative.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
  "commons-directed",
);
const EVIDENCE_CACHE = path.join(
  ROOT,
  ".agent-runtime",
  "product-media-audit-cache",
  "official-audit",
  "commons-directed",
  "evidence-images",
);
const capturedAt = new Date().toISOString();
const commonsRobotsUrl = "https://commons.wikimedia.org/robots.txt";

const records = [
  {
    auditId: "commons-daddario-exl110-7",
    category: "guitar-strings",
    brand: "D'Addario",
    productName: "EXL110-7 XL Nickel Wound 7-String Regular Light 10-59",
    modelOrSku: "EXL110-7",
    filePage:
      "https://commons.wikimedia.org/wiki/File:D%27Addario_EXL110-7_(9897215333).jpg",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 2.0 Generic license.",
    author: "Mekkjp from Japan",
    photoEvidence:
      "File page states instance of photograph and records Apple iPhone 5 EXIF, exposure 1/20 sec, f/2.4, ISO 100.",
    procurementUrl:
      "https://www.daddario.com/products/exl110-7-xl-nickel-wound-electric-guitar-strings-7-string-regular-light-10-59",
    procurementEvidence:
      "Current official D'Addario product page identifies EXL110-7 and the 10-59 seven-string set.",
  },
  {
    auditId: "commons-ernie-ball-p02221",
    category: "guitar-strings",
    brand: "Ernie Ball",
    productName:
      "Regular Slinky Nickel Wound Electric Guitar Strings 10-46 Gauge",
    modelOrSku: "P02221",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Ernie_Ball_Regular_Slinky_10-46_nickel_wound_electric_guitar_strings.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Skimel",
    photoEvidence:
      "Own-work file page records image/jpeg plus camera EXIF including ISO 1061, 0.04-second exposure, f/2, and 3.4 mm focal length.",
    procurementUrl:
      "https://www.ernieball.com/guitar-strings/electric-guitar-strings/6-string",
    procurementEvidence:
      "Current official Ernie Ball shop page lists Regular Slinky 10-46, SKU P02221, price, and Shop Now.",
  },
  {
    auditId: "commons-korg-ma-2",
    category: "metronomes",
    brand: "Korg",
    productName: "MA-2 Digital Metronome",
    modelOrSku: "MA-2",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Korg_MA-2_Digital_Metronome_(Front_and_Side).jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Multicherry",
    photoEvidence:
      "Own-work file page records original camera timestamps and structured data depicting a Korg metronome.",
    procurementUrl: "https://www.korg.com/us/products/tuners/ma_2/",
    procurementEvidence:
      "Current official Korg product page identifies the MA-2 metronome.",
  },
  {
    auditId: "commons-boss-db-90",
    category: "metronomes",
    brand: "BOSS",
    productName: "Dr. Beat DB-90 Metronome",
    modelOrSku: "DB-90",
    filePage: "https://commons.wikimedia.org/wiki/File:Bossmetronome.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 3.0 Unported license.",
    author: "Dhscommtech",
    photoEvidence:
      "File description calls it a photograph of a BOSS Dr. Beat DB-90; EXIF records Canon EOS Digital Rebel, exposure 1/6 sec, f/10, ISO 400, 50 mm.",
    procurementUrl: "https://www.boss.info/us/products/db-90/",
    procurementEvidence:
      "Current official BOSS product page identifies the DB-90 Dr. Beat metronome.",
  },
  {
    auditId: "commons-boss-tu-80",
    category: "metronomes",
    brand: "BOSS",
    productName: "TU-80 Tuner & Metronome",
    modelOrSku: "TU-80",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Tuner%26Metronome.jpg",
    license: "Public domain",
    licenseUrl:
      "https://commons.wikimedia.org/wiki/File:Tuner%26Metronome.jpg#Licensing",
    exactLicenseQuote:
      "I, the copyright holder of this work, release this work into the public domain. This applies worldwide.",
    author: "Tired time",
    photoEvidence:
      "Own-work file page identifies the pictured BOSS TU-80 Tuner & Metronome and supplies a full-resolution JPEG photograph.",
    procurementUrl: "https://www.boss.info/us/products/tu-80/",
    procurementEvidence:
      "Official BOSS TU-80 page remains online, but current purchase availability is not established.",
    forceReject: "current-procurement-not-established",
  },
  {
    auditId: "commons-daddario-ej43",
    category: "guitar-strings",
    brand: "D'Addario",
    productName: "Pro-Arté Nylon Classical Guitar Strings Light Tension",
    modelOrSku: "EJ43",
    filePage: "https://commons.wikimedia.org/wiki/File:EJ43.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Sp5uhe",
    photoEvidence:
      "File page describes an EJ43 package and supplies camera-origin JPEG/EXIF evidence.",
    procurementUrl:
      "https://www.daddario.com/products/ej43-pro-arte-nylon-classical-guitar-strings-light-tension",
    procurementEvidence:
      "Current official D'Addario product page identifies EJ43 Pro-Arté light-tension classical strings.",
  },
  {
    auditId: "commons-ernie-ball-bass-p02836",
    category: "guitar-strings",
    brand: "Ernie Ball",
    productName: "5-String Regular Slinky Bass Strings 45-130",
    modelOrSku: "P02836",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Ernie_Ball_5-string_regular_slinky_bass_strings_45-130_(cropped).jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Skimel",
    photoEvidence:
      "Own-work file page identifies the exact 45-130 five-string set and provides camera EXIF/photograph metadata.",
    procurementUrl:
      "https://www.ernieball.com/guitar-strings/bass-guitar-strings/slinky-nickel-wound-electric-bass-strings/5-strings",
    procurementEvidence:
      "Current official Ernie Ball page lists the 45-130 five-string Regular Slinky set, SKU P02836.",
  },
  {
    auditId: "commons-dunlop-rwn1046",
    category: "guitar-strings",
    brand: "Dunlop",
    productName: "Rev. Willy's Electric Guitar Strings 10-46",
    modelOrSku: "RWN1046",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Struny_do_gitary_elektrycznej_RWN1046_Electric_Reverend_Willy%27s_10-46_firmy_Dunlop.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "muzyczny.pl / VRT-confirmed",
    photoEvidence:
      "File page identifies exact model RWN1046 and supplies directly-photographed camera EXIF.",
    procurementUrl:
      "https://www.jimdunlop.com/rev-willys-electric-guitar-strings-10-46/",
    procurementEvidence:
      "Current official Dunlop shop page identifies RWN1046 Rev. Willy's 10-46 strings.",
  },
  {
    auditId: "commons-dunlop-gator-417-096",
    category: "picks",
    brand: "Dunlop",
    productName: "Gator Grip Pick .96mm",
    modelOrSku: "417-096",
    filePage: "https://commons.wikimedia.org/wiki/File:Dunlop_Gator.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Urban Versis 32",
    photoEvidence:
      "File page states instance of photograph and records Canon PowerShot EXIF; the pictured pick is marked 0.96 mm.",
    procurementUrl: "https://www.jimdunlop.com/gator-grip-pick-96mm/",
    procurementEvidence:
      "Current official Dunlop shop lists Gator Grip .96mm, SKU 417-096.",
  },
  {
    auditId: "commons-big-stubby-mixed-gauges",
    category: "picks",
    brand: "Dunlop",
    productName: "Big Stubby Guitar Picks (multiple gauges)",
    modelOrSku: "475-series",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Big_Stubby_Guitar_Picks.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "Urban Versis 32",
    photoEvidence:
      "File page states instance of photograph and records Canon PowerShot EXIF.",
    procurementUrl: "https://www.jimdunlop.com/products/guitar-picks/",
    procurementEvidence:
      "Current official Dunlop catalog lists 475-100, 475-200, and 475-300 separately.",
    forceReject:
      "one-photo-depicts-multiple-distinct-gauge-skus-not-an-exact-pack",
  },
  {
    auditId: "commons-jimi-hendrix-pick-tin",
    category: "picks",
    brand: "Dunlop",
    productName: "Jimi Hendrix Pick Tin",
    modelOrSku: "variant-unresolved",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Jimi_Hendrix_Pick_Tin.jpeg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "AnatolyPm",
    photoEvidence:
      "Phone-origin file page and EXIF support a real photograph of a Dunlop Jimi Hendrix tin.",
    procurementUrl:
      "https://www.jimdunlop.com/26903101301-jimi-hendrix-pick-tin/",
    procurementEvidence:
      "Current official page lists JHPT03H, but the Commons description does not prove that exact tin variant.",
    forceReject: "exact-current-tin-variant-not-established",
  },
  {
    auditId: "commons-seiko-spm320b",
    category: "metronomes",
    brand: "Seiko",
    productName: "SPM320 Pendulum Metronome Noir Black",
    modelOrSku: "SPM320B",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Metronom_SPM320B_firmy_Seiko.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.",
    author: "muzyczny.pl / VRT-confirmed",
    photoEvidence:
      "VRT-confirmed file page records Nikon D80 EXIF and explicitly says scene type is a directly photographed image.",
    procurementUrl:
      "https://music.sii.co.jp/products/metronome/spm320/",
    procurementEvidence:
      "Current official Seiko page lists SPM320 and Noir Black (B) as a current color variation with RRP.",
  },
  {
    auditId: "commons-wittner-836",
    category: "metronomes",
    brand: "Wittner",
    productName: "Taktell Piccolo Series 830 Black",
    modelOrSku: "836",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Metronome_Wittner_Taktell.jpg",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    exactLicenseQuote:
      "This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.",
    author: "Benoît Prieur",
    photoEvidence:
      "Own-work file page records Apple iPhone 6 EXIF and identifies a black Wittner Taktell Piccolo.",
    procurementUrl:
      "https://wittner-gmbh.de/wittner_metronome_piccolo.html",
    procurementEvidence:
      "Current official Wittner page lists Taktell Piccolo Series 830 black, model/article 836.",
  },
  {
    auditId: "commons-korg-ma-30",
    category: "metronomes",
    brand: "Korg",
    productName: "MA-30 Digital Metronome",
    modelOrSku: "MA-30",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Metr%C3%B3nomo_digital_Korg_MA-30.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 3.0 Unported license.",
    author: "Willtron",
    photoEvidence:
      "File page calls it a photograph and records Nikon D40 EXIF.",
    procurementUrl: "https://www.korg.com/us/products/tuners/ma_2/",
    procurementEvidence:
      "Official current page is for successor MA-2, not MA-30.",
    forceReject: "current-procurement-not-established",
  },
  {
    auditId: "commons-seiko-dm-20",
    category: "metronomes",
    brand: "Seiko",
    productName: "DM-20 Digital Metronome",
    modelOrSku: "DM-20",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Seiko_DM-20_20060910.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    exactLicenseQuote:
      "This file is licensed under the Creative Commons Attribution-Share Alike 3.0 Unported license.",
    author: "Nosferatu it",
    photoEvidence:
      "Own-work file page records Olympus camera EXIF for the Seiko DM-20.",
    procurementUrl: "https://music.sii.co.jp/en/products/metronome",
    procurementEvidence:
      "Current official Seiko lineup omits DM-20.",
    forceReject: "current-procurement-not-established",
  },
];

async function fetchText(url) {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
      signal: AbortSignal.timeout(45_000),
    });
    return {
      ok: response.ok,
      status: response.status,
      finalUrl: response.url,
      text: await response.text(),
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
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await fetch(url, {
      headers: { "user-agent": "CommonChordCatalogAudit/1.0" },
      signal: AbortSignal.timeout(45_000),
    });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (response.status !== 429 || attempt === 4) {
      throw new Error(`${response.status} ${url}`);
    }
    const retryAfter = Number(response.headers.get("retry-after") ?? 30);
    console.warn(
      `Wikimedia 429 for ${url}; honoring Retry-After ${retryAfter}s (attempt ${attempt}/4)`,
    );
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(60, Math.max(10, retryAfter)) * 1_000)
    );
  }
  throw new Error(`Unreachable retry state for ${url}`);
}

await mkdir(EVIDENCE_CACHE, { recursive: true });
const commonsRobots = await fetchText(commonsRobotsUrl);
const starStart = commonsRobots.text.indexOf("User-agent: *");
const nextAgent = commonsRobots.text.indexOf("\nUser-agent:", starStart + 1);
const starRules = commonsRobots.text.slice(
  starStart,
  nextAgent === -1 ? undefined : nextAgent,
);
const starDisallows = [...starRules.matchAll(/^Disallow:\s*(\S*)/gmi)]
  .map((match) => match[1])
  .filter(Boolean);
function robotsAllows(pathname) {
  return !starDisallows.some((rule) => pathname.startsWith(rule));
}
const candidates = [];

for (const record of records) {
  await new Promise((resolve) => setTimeout(resolve, 5_000));
  const [filePage, procurement] = await Promise.all([
    fetchText(record.filePage),
    fetchText(record.procurementUrl),
  ]);
  const fileHtmlAllowed = robotsAllows(new URL(record.filePage).pathname);
  const imageUrl = filePage.text.match(
    /<div class="fullMedia">[\s\S]*?<a href="(https:\/\/upload\.wikimedia\.org\/[^"]+)" class="internal"[^>]*>Original file<\/a>/,
  )?.[1]?.replaceAll("&amp;", "&");
  if (!imageUrl) throw new Error(`Original-file link missing: ${record.filePage}`);
  const cachedPath = path.join(
    EVIDENCE_CACHE,
    `${record.auditId}.jpg`,
  );
  let buffer;
  try {
    buffer = await readFile(cachedPath);
  } catch {
    buffer = await fetchBuffer(imageUrl);
  }
  const metadata = await sharp(buffer).metadata();
  const format = metadata.format ?? "bin";
  const extension = format === "jpeg" ? "jpg" : format;
  const localPath = path.join(
    EVIDENCE_CACHE,
    `${record.auditId}.${extension}`,
  );
  await writeFile(localPath, buffer);
  const longestEdge = Math.max(metadata.width ?? 0, metadata.height ?? 0);
  const procurementModelPresent =
    procurement.ok &&
    procurement.text.toLowerCase().includes(
      record.modelOrSku.toLowerCase(),
    );
  const rejectionReasons = [];
  if (longestEdge < 1600) rejectionReasons.push("source-longest-edge-below-1600");
  if (!fileHtmlAllowed) rejectionReasons.push("commons-file-html-robots-blocked");
  if (!procurementModelPresent) {
    rejectionReasons.push("official-procurement-page-model-not-confirmed");
  }
  if (record.forceReject) rejectionReasons.push(record.forceReject);
  rejectionReasons.push(
    "individual-visual-review-required",
    "current-procurement-evidence-incomplete",
  );

  candidates.push({
    ...record,
    supplier: "Wikimedia Commons exact-SKU file + current brand procurement page",
    capturedAt,
    procurementEvidence: {
      officialProductUrl: procurement.finalUrl,
      httpStatus: procurement.status,
      modelPresent: procurementModelPresent,
      capturedAt,
      evidence: record.procurementEvidence,
    },
    imageEvidence: {
      sourceUrl: imageUrl,
      filePageUrl: record.filePage,
      capturedAt,
      width: metadata.width ?? null,
      height: metadata.height ?? null,
      longestEdge,
      format,
      bytes: buffer.length,
      sha256: createHash("sha256").update(buffer).digest("hex"),
    },
    rightsEvidence: {
      url: record.filePage,
      license: record.license,
      licenseUrl: record.licenseUrl,
      exactQuote: record.exactLicenseQuote,
      author: record.author,
      capturedAt,
    },
    robotsEvidence: {
      url: commonsRobotsUrl,
      capturedAt,
      httpStatus: commonsRobots.status,
      fileHtmlAllowed,
      exactPathUsed: new URL(record.filePage).pathname,
      note:
        "Only public /wiki/File HTML and the page-linked original image were read; no /w/ API endpoint was used.",
    },
    realPhotoEvidence: {
      status: "pending-individual-visual-review",
      note:
        `${record.photoEvidence} This is source evidence only and does not constitute an acceptance decision.`,
    },
    localEvidenceImage: path
      .relative(ROOT, localPath)
      .replaceAll("\\", "/"),
    decision: rejectionReasons.length ? "rejected" : "accepted",
    rejectionReasons,
  });
}

await writeFile(
  path.join(OUT, "directed-candidates.json"),
  `${JSON.stringify(
    {
      schemaVersion: 1,
      generatedAt: capturedAt,
      policy:
        "Exact recognizable SKU, explicit CC/PD, longest edge >=1600, file-page/EXIF photograph evidence, and a current official procurement page are all mandatory.",
      candidates,
    },
    null,
    2,
  )}\n`,
);
console.log(
  JSON.stringify(
    candidates.map((candidate) => ({
      auditId: candidate.auditId,
      decision: candidate.decision,
      dimensions:
        `${candidate.imageEvidence.width}x${candidate.imageEvidence.height}`,
      procurementStatus: candidate.procurementEvidence.httpStatus,
      rejectionReasons: candidate.rejectionReasons,
    })),
    null,
    2,
  ),
);
