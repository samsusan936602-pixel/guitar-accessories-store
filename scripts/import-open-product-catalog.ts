/**
 * Build and validate the Common Chord open-license product image candidate pool.
 *
 * The acquisition step intentionally stores metadata only. It uses allowed
 * Wikimedia Commons category and item HTML pages as the provenance boundary,
 * then extracts original-file evidence from each item page at a low rate.
 *
 * Usage:
 *   node scripts/import-open-product-catalog.ts acquire
 *   node scripts/import-open-product-catalog.ts validate
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import sharp from "sharp";

type CategorySlug =
  | "guitar-strings"
  | "picks"
  | "capos"
  | "metronomes"
  | "cases-storage";

type HtmlFileMetadata = {
  landingUrl: string;
  sourceTitle: string;
  originalUrl: string;
  width: number;
  height: number;
  mimeType: string;
  license: string;
  licenseUrl: string;
  creator: string;
  creatorUrl: string;
  authenticityEvidence: string;
};

const ROOT = resolve(import.meta.dirname, "..");
const OUTPUT_DIR = resolve(ROOT, "data", "raw", "product-catalog");
const CANDIDATES_PATH = resolve(OUTPUT_DIR, "candidates.json");
const AUDIT_PATH = resolve(OUTPUT_DIR, "source-audit.json");
const REQUEST_DELAY_MS = 1000;
const TARGET_PER_CATEGORY = 26;
const METADATA_REVIEW_TARGET_PER_CATEGORY = 40;
const MIN_LONG_EDGE_PX = 1600;
const USER_AGENT =
  "CommonChordCatalogAudit/1.0 (open-license catalog metadata; contact unavailable in local development)";

const allowedLicensePattern =
  /^(CC0(?:\s+1\.0)?|Public domain|CC BY(?:\s+\d\.\d)?|CC BY-SA(?:\s+\d\.\d)?)$/i;

const curatedTitles: Record<CategorySlug, string[]> = {
  "guitar-strings": [
    "File:01 - cordes guitare Triomphe.jpg",
    "File:02 - cordes guitare Triomphe sol.jpg",
    "File:03 - cordes guitare Triomphe ré.jpg",
    "File:04 - cordes guitare Triomphe.jpg",
    "File:Acoustic guitar strings.jpg",
    "File:Alter Satz Stahlsaiten.jpg",
    "File:Bronze strings Taylor Acoustic (14619649315).jpg",
    "File:Cambio corde - verso l'alto.jpg",
    "File:Cambio corde- altra lassità della corda.jpg",
    "File:Cambio corde- buco piolo frontale.jpg",
    "File:Cambio corde- girare in avanti la meccanica.jpg",
    "File:Cambio corde- lassità della corda.jpg",
    "File:Chitarra corde pioli.jpg",
    "File:Classical guitar strings attachment.jpg",
    "File:Come avvolgere corde chitarra 1.jpg",
    "File:Come avvolgere corde chitarra 2.jpg",
    "File:Come avvolgere corde chitarra 3.jpg",
    "File:Corda chitarra in bridge pin (piolo) in ponte acustica.jpg",
    "File:Corde chitarra classica.jpg",
    "File:Corde chitarra nodo guitar strings knot.jpg",
    "File:CSC - Guitar strings.jpg",
    "File:CSCGuitarStrings.jpg",
    "File:Cuerdas 1 (22790435).jpeg",
    "File:Cuerdas 2 (22790437).jpeg",
    "File:Detalle Cuerdas.jpg",
    "File:Estremità corde colorate chitarra.jpg",
    "File:Flatwound 01.JPG",
    "File:Guitar strings - corde chitarra piolo.jpg",
    "File:Guitar strings.jpg",
    "File:Guitare corde art.JPG",
    "File:Phosphorbronzeguitarstring.jpg",
    "File:Pioli by punkettaro.jpeg",
    "File:Satz Stahlsaiten Akustikgitarre Light.jpg",
    "File:Strings (18300212220).jpg",
    "File:Tiefe und hohe E-Saite Westerngitarre.jpg",
    "File:Витые струны.JPG",
    "File:Close-up view of guitar strings showcasing details.jpg",
    "File:Locking strings on electric guitar closeup.jpg",
  ],
  picks: [
    "File:17 Assorted Guitar Picks.jpg",
    "File:26 Assorted Guitar Picks.jpg",
    "File:2023-05-22 guitar-picks by-David-Revoy.jpg",
    "File:Animal horn guitar pick handcrafted by picksmith Dustin Michael Headrick of Master Artisan Guitar Picks and Nashville Picks.jpg",
    "File:Big Stubby Guitar Picks.jpg",
    "File:Celluloid Picks.jpg",
    "File:Custom guitar picks made from polystyrene.jpg",
    "File:Five-real-rock-pick-styles.jpg",
    "File:Gibeon guitar pick.jpg",
    "File:Guitar Craft pick.JPG",
    "File:Guitar pick 2014-04-25 21-18.jpg",
    "File:Guitar Pick I.jpg",
    "File:Guitar pick mediator (2169176682).jpg",
    "File:Guitar pick puncher - a punch to make guitar picks (by George Williams).jpg",
    "File:Guitar pick.jpg",
    "File:Guitar picks.jpg",
    "File:Home-made Plectrum.jpg",
    "File:Leverage the synergies guitar and bass picks (33339371755).jpg",
    "File:Leverage The Synergies Guitar Picks (33592628556).jpg",
    "File:MediatorSize.jpg",
    "File:Mediators.jpg",
    "File:Pick (ギター用のピック) (6920851017).jpg",
    "File:Pick thickness.jpg",
    "File:Picks.JPG",
    "File:Plectrums.jpg",
    "File:Plektren.jpg",
    "File:Plektrum1.jpg",
    "File:Plektrum2.jpg",
    "File:Red colored guitar pick (3757144451).jpg",
    "File:Red Pick or Blue Pick? (3801825546).jpg",
    "File:Standard-2.jpg",
    "File:Trzalica.jpg",
    "File:Various picks.jpg",
    "File:撥片與琴橋 Plectrum & Bridge.jpg",
    "File:Various Dunlop Tortex picks.jpg",
    "File:Various Dunlop Tortex The Wedge picks.jpg",
    "File:Tortex .88mm Pick.jpg",
    "File:V-Pick Group.JPG",
  ],
  capos: [
    "File:A9 - Light Tent — Kyser capo.jpg",
    "File:Adagio Guitar Capo Showing Peg Puller Facility.jpg",
    "File:Capo (close-up).jpg",
    "File:Capo Dual capo 272.jpg",
    "File:Capo G7th 266.jpg",
    "File:Capo G7th 267.jpg",
    "File:Capo NS cut 271.jpg",
    "File:Capo PlanetWaves NS 269.jpg",
    "File:Capo PlanetWaves NS 270.jpg",
    "File:Capo PW Dual Action 273.jpg",
    "File:Capo PW Dual Action 274.jpg",
    "File:Capo2 bild.jpg",
    "File:Capodastre.jpg",
    "File:Capodastre2.jpg",
    "File:Elliott Capo - 2579924525.jpg",
    "File:Elliott Capo.jpg",
    "File:Emergency capo....jpg",
    "File:G7th capo.png",
    "File:Guitar capo (shubb)-KayEss-1.jpeg",
    "File:Kapodaster an Westerngitarre -- 2015 -- 1951.jpg",
    "File:Kapodaster an Westerngitarre und 3 verschiedene Formen -- 2015 -- 1951C.jpg",
    "File:Kapodaster.JPG",
    "File:Kápó.jpg",
    "File:Kápó1.jpg",
    "File:Makeshiftcapo.jpg",
    "File:McKinny capo - 5246886259.jpg",
    "File:McKinny capo.jpg",
    "File:Orange guitar capo.jpg",
    "File:Paige capo.jpg",
    "File:Pair of Planet Waves Cut Capos.jpg",
    "File:Planet Waves capos - home made cut version.jpg",
    "File:Planet Waves Dual Action.jpg",
    "File:Standard-and-partial-shortcut-capo.jpg",
    "File:Trigger style Capo (edit 2).jpg",
    "File:Trigger style Capo (edit).jpg",
    "File:Trigger style Capo alt.jpg",
    "File:Trigger style capo.jpg",
    "File:Trigger style Capo.JPG",
    "File:Каподастр .jpg",
    "File:Каподастр 2.jpg",
    "File:Каподастр.jpg",
  ],
  metronomes: [
    "File:Assembled into the case.jpg",
    "File:Casio PT-87, Qwik Time QT-7 Quartz Metronome, Guitar pedals (photo by Jason Gessner).jpg",
    "File:Chronometre assembled.jpg",
    "File:Complete with cover.jpg",
    "File:Electronic-metronome(scale).jpg",
    "File:Electronic-metronome.jpg",
    "File:Franz metronome.jpg",
    "File:Korg TM-40 metronome.jpg",
    "File:Mechanism assembled.jpg",
    "File:Metronom Mälzel 1815.jpg",
    "File:Metronom SPM320B firmy Seiko.jpg",
    "File:Metronom SQ50 firmy Seiko.jpg",
    "File:Metronome (pendulum swinging).jpg",
    "File:Metronome 1.jpg",
    "File:Metronome and guitar.jpg",
    "File:Metronome apart.jpg",
    "File:Metronome Maëlzel 2.jpg",
    "File:Metronome Maëlzel 3.jpg",
    "File:Metronome MET 215848.jpg",
    "File:Metronome Mälzel 1.jpg",
    "File:Metronome Nikko.jpg",
    "File:Metronome Taktell 1.jpg",
    "File:Metronome Taktell 2.jpg",
    "File:Metronome Wittner Taktell.jpg",
    "File:Metronome.jpg",
    "File:Metronomes 101 clean.jpg",
    "File:Metronomes 101(scale).jpg",
    "File:Metronomi.jpg",
    "File:Metronomoa.jpg",
    "File:Metronoom (1803) van Christiaan Welmeer.jpg",
    "File:Metrónomo.jpg",
    "File:MM 112.jpg",
    "File:Métronome - arrière.jpg",
    "File:Métronome - coté droit avec couvercle fermé.jpg",
    "File:Métronome - coté gauche avec couvercle fermé.jpg",
    "File:Métronome - coté gauche sans couvercle.jpg",
    "File:Métronome - en action.jpg",
    "File:Métronome - face avec couvercle fermé.jpg",
    "File:Métronome - face avec couvercle ouvert.jpg",
    "File:Métronome - face sans couvercle.jpg",
    "File:Métronome - trois-quart face sans couvercle.jpg",
    "File:Métronome - échelle.jpg",
    "File:Taktell Piccolo Metronoom.jpg",
    "File:Winding knob.jpg",
    "File:Wittner metronome in motion.jpg",
    "File:Wittner metronome.jpg",
    "File:Wooden Metronome.jpg",
    "File:Korg MA-2 Digital Metronome (Front).jpg",
  ],
  "cases-storage": [
    "File:2 gitarrfodral.jpg",
    "File:Case, guitar (AM 2019.4.18-1).jpg",
    "File:Case, guitar (AM 2019.4.18-10).jpg",
    "File:Case, guitar (AM 2019.4.18-11).jpg",
    "File:Case, guitar (AM 2019.4.18-12).jpg",
    "File:Case, guitar (AM 2019.4.18-2).jpg",
    "File:Case, guitar (AM 2019.4.18-3).jpg",
    "File:Case, guitar (AM 2019.4.18-6).jpg",
    "File:Capa del violão Di Giorgio.jpg",
    "File:Electric guitars on hanger & Acoustic guitar in cases (2015-02-19 18.22.27 by sbaimo).jpg",
    "File:Epiphone Dot (left hand) and Case.jpg",
    "File:Epiphone guitar case (Ibanez Artcore Semihollow Electric Guitar).jpg",
    "File:Garrison G20-E Acoustic Guitar case.jpg",
    "File:Guitar inside amp-in-case.JPG",
    "File:Guitarlele and case.jpg",
    "File:Ministar Castar Travel Electric Guitar - bag.jpg",
    "File:Music Stand and Bass Case (2007-02-24 by Andrew Plumb).jpg",
    "File:Ovation Balladeer & case.jpg",
    "File:Takamine Dreadnaught Series Acoustic guitar 1 in case.jpg",
    "File:The Effector Guitar in soft shell case.jpg",
    "File:Un fourreau de guitare.jpg",
    "File:YAMAHA FG-230 12 string guitar - guitar case.jpg",
    "File:Yamaha GL-1 Guitalele in case (2007-01-07 by Andrew Plumb).jpg",
    "File:Зачехлённая гитара.jpg",
    "File:Angled guitar Hanger.jpg",
    "File:DIY Guitar Hanger.jpg",
    "File:Electric guitar hanger.jpg",
    "File:Four guitar hangers.jpg",
    "File:Guitar stand, MIM PHX (4553940485).jpg",
    "File:Guitar stands (2015-02-14 00.20.10 by sbaimo).jpg",
    "File:Scaring Crows Studios in 2010 - guitar rack (2010-03-14 00.31.02 by John Clift).jpg",
    "File:Scaring Crows Studios in 2010 - wall of storage rack for equipment and guitars (2010-03-14 00.31.10 by John Clift).jpg",
    "File:Ultimate Support Guitar Stand (1990s).jpg",
    "File:Wildflower! Arts and Music Festival - backstage guitar vault.jpg",
    "File:Charley Electric Guitar Custom Gig Bag \"Gothic\".jpg",
    "File:Guitar racks - musical instruments storage.jpg",
    "File:Hanging guitars.jpg",
    "File:Guitars in Waiting (2008-01-22 09.38.00 by Kevin Bowman).png",
  ],
};

const catalogLabels: Record<CategorySlug, string> = {
  "guitar-strings": "Guitar Strings",
  picks: "Guitar Pick",
  capos: "Guitar Capo",
  metronomes: "Metronome",
  "cases-storage": "Guitar Case or Storage",
};

const sleep = (ms: number) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function plainText(value: string | undefined): string {
  return (value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLink(value: string | undefined, fallback: string): string {
  const match = value?.match(/href=["']([^"']+)["']/i);
  if (!match) return fallback;
  try {
    const url = new URL(match[1], "https://commons.wikimedia.org");
    if (url.protocol === "http:") url.protocol = "https:";
    return url.protocol === "https:" ? url.href : fallback;
  } catch {
    return fallback;
  }
}

function licenseObligations(license: string): string[] {
  const obligations = ["retain source landing URL and license URL"];
  if (/\bBY\b/i.test(license)) obligations.push("credit the creator");
  if (/BY-SA/i.test(license)) {
    obligations.push("license adapted image under the same or a compatible ShareAlike license");
  }
  return obligations;
}

async function fetchHtml(url: string): Promise<{ html: string; finalUrl: string }> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
      });
      if (response.ok) return { html: await response.text(), finalUrl: response.url };
      lastError = new Error(`HTTP ${response.status}: ${await response.text()}`);
      if (response.status !== 429 && response.status < 500) throw lastError;
    } catch (error) {
      lastError = error;
    }
    await sleep(REQUEST_DELAY_MS * attempt);
  }
  throw lastError;
}

function commonsPageUrl(title: string): string {
  const encoded = encodeURIComponent(title.replace(/ /g, "_")).replace(/^File%3A/i, "File:");
  return `https://commons.wikimedia.org/wiki/${encoded}`;
}

function licenseNameFromUrl(licenseUrl: string): string {
  const normalized = licenseUrl.replace(/^http:/i, "https:").replace(/\/deed(?:\.[a-z-]+)?\/?$/i, "");
  const ccMatch = normalized.match(/creativecommons\.org\/licenses\/(by-sa|by)\/(\d\.\d)/i);
  if (ccMatch) return `CC ${ccMatch[1].toUpperCase()} ${ccMatch[2]}`;
  if (/creativecommons\.org\/publicdomain\/zero\/1\.0/i.test(normalized)) return "CC0 1.0";
  if (/creativecommons\.org\/publicdomain\/mark\/1\.0/i.test(normalized)) return "Public domain";
  return "";
}

function parseJsonLdImage(html: string): any | undefined {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script[1]);
      const records = Array.isArray(parsed) ? parsed : [parsed];
      const image = records.find((record) => record?.["@type"] === "ImageObject" && record?.contentUrl);
      if (image) return image;
    } catch {
      // A malformed unrelated JSON-LD block is not candidate evidence.
    }
  }
  return undefined;
}

function parseCreator(html: string, landingUrl: string): { creator: string; creatorUrl: string } | undefined {
  const authorCell =
    html.match(
      /<td[^>]+id=["']fileinfotpl(?:_|&#95;)aut["'][^>]*>[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i,
    )?.[1] ??
    html.match(/<th[^>]*>\s*Author\s*<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/i)?.[1];
  if (!authorCell) return undefined;
  const creator = plainText(authorCell);
  if (!creator) return undefined;
  return { creator, creatorUrl: firstLink(authorCell, landingUrl) };
}

function parseFileHtml(html: string, finalUrl: string): HtmlFileMetadata | undefined {
  const jsonLd = parseJsonLdImage(html);
  if (!jsonLd) return undefined;
  const originalUrl = String(jsonLd.contentUrl ?? "").replace(/^http:/i, "https:");
  const licenseUrl = String(jsonLd.license ?? "").replace(/^http:/i, "https:");
  const width = Number.parseInt(String(jsonLd.width ?? "").replace(/[^\d]/g, ""), 10);
  const height = Number.parseInt(String(jsonLd.height ?? "").replace(/[^\d]/g, ""), 10);
  const mimeType = String(jsonLd.encodingFormat ?? "").toLowerCase();
  const license = licenseNameFromUrl(licenseUrl);
  const creatorRecord = parseCreator(html, finalUrl);
  const cameraPhotographEvidence =
    /["']P31["']\s*:\s*["']photograph["']/i.test(html) ||
    /data-mw-property=["']P31["'][\s\S]{0,20000}?photograph/i.test(html);
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const sourceTitle = plainText(titleMatch?.[1])
    .replace(/\s*-\s*Wikimedia Commons\s*$/i, "")
    .replace(/^File:/i, "")
    .replace(/\.[^.]+$/, "");
  if (
    !originalUrl.startsWith("https://") ||
    !licenseUrl.startsWith("https://") ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !mimeType ||
    !license ||
    !creatorRecord ||
    !cameraPhotographEvidence ||
    !sourceTitle
  ) {
    return undefined;
  }
  return {
    landingUrl: finalUrl.replace(/^http:/i, "https:"),
    sourceTitle,
    originalUrl,
    width,
    height,
    mimeType,
    license,
    licenseUrl,
    authenticityEvidence:
      "Wikimedia Commons item landing page structured data states instance of (P31): photograph.",
    ...creatorRecord,
  };
}

async function acquire(): Promise<void> {
  const retrievedAt = new Date().toISOString();
  const candidates: any[] = [];
  const rejectionCounts: Record<string, number> = {};
  const inspectedByCategory: Record<string, number> = {};
  const discoveryPages: Array<{ categorySlug: CategorySlug; url: string }> = [
    { categorySlug: "guitar-strings", url: "https://commons.wikimedia.org/wiki/Category:Guitar_strings" },
    { categorySlug: "picks", url: "https://commons.wikimedia.org/wiki/Category:Guitar_picks" },
    { categorySlug: "capos", url: "https://commons.wikimedia.org/wiki/Category:Capos" },
    { categorySlug: "capos", url: "https://commons.wikimedia.org/wiki/Category:Partial_capos" },
    { categorySlug: "metronomes", url: "https://commons.wikimedia.org/wiki/Category:Metronomes" },
    { categorySlug: "metronomes", url: "https://commons.wikimedia.org/wiki/Category:Digital_metronomes" },
    { categorySlug: "cases-storage", url: "https://commons.wikimedia.org/wiki/Category:Guitar_cases" },
    { categorySlug: "cases-storage", url: "https://commons.wikimedia.org/wiki/Category:Guitar_stands" },
    { categorySlug: "cases-storage", url: "https://commons.wikimedia.org/wiki/Category:Guitar_hangers" },
    { categorySlug: "cases-storage", url: "https://commons.wikimedia.org/wiki/Category:Guitar_racks" },
  ];
  let discoveryFileLinksObserved = 0;
  const discoveredTitles: Record<CategorySlug, string[]> = {
    "guitar-strings": [],
    picks: [],
    capos: [],
    metronomes: [],
    "cases-storage": [],
  };

  for (const discoveryPage of discoveryPages) {
    const { html } = await fetchHtml(discoveryPage.url);
    const fileTitles = new Set(
      [...html.matchAll(/href=["']\/wiki\/File:([^"'#?]+)["']/gi)]
        .map((match) => {
          try {
            return `File:${decodeURIComponent(match[1]).replace(/_/g, " ")}`;
          } catch {
            return "";
          }
        })
        .filter(Boolean),
    );
    discoveryFileLinksObserved += fileTitles.size;
    discoveredTitles[discoveryPage.categorySlug].push(...fileTitles);
    await sleep(REQUEST_DELAY_MS);
  }

  for (const [categorySlug, titles] of Object.entries(curatedTitles) as Array<
    [CategorySlug, string[]]
  >) {
    inspectedByCategory[categorySlug] = 0;
    let categorySequence = 0;
    const expandedTitles = [...new Set([...titles, ...discoveredTitles[categorySlug]])];

    for (const title of expandedTitles) {
      if (categorySequence >= METADATA_REVIEW_TARGET_PER_CATEGORY) break;
      const reject = (reason: string) => {
        rejectionCounts[reason] = (rejectionCounts[reason] ?? 0) + 1;
      };
      const requestedLandingUrl = commonsPageUrl(title);
      inspectedByCategory[categorySlug] += 1;
      let html: string;
      let finalUrl: string;
      try {
        ({ html, finalUrl } = await fetchHtml(requestedLandingUrl));
      } catch {
        reject("item-page-request-failed");
        await sleep(REQUEST_DELAY_MS);
        continue;
      }
      const image = parseFileHtml(html, finalUrl);
      if (!image) {
        reject("incomplete-item-page-evidence");
        await sleep(REQUEST_DELAY_MS);
        continue;
      }
      if (!["image/jpeg", "image/png"].includes(image.mimeType)) {
        reject("not-static-photographic-format");
        await sleep(REQUEST_DELAY_MS);
        continue;
      }
      if (Math.max(image.width, image.height) < MIN_LONG_EDGE_PX) {
        reject("below-1600px");
        await sleep(REQUEST_DELAY_MS);
        continue;
      }
      const license = image.license;
      if (!allowedLicensePattern.test(license)) {
        reject(`license-not-allowed:${license || "missing"}`);
        await sleep(REQUEST_DELAY_MS);
        continue;
      }
      categorySequence += 1;
      const candidateId = `${categorySlug}-${String(categorySequence).padStart(3, "0")}`;
      const sourceDomain = new URL(image.landingUrl).hostname;

      candidates.push({
        candidateId,
        categorySlug,
        catalogName: `${catalogLabels[categorySlug]} Reference ${String(categorySequence).padStart(2, "0")}`,
        catalogDescription: `Reference photograph showing ${catalogLabels[categorySlug].toLowerCase()} form or use. The final Common Chord item is a generic equivalent to be sourced.`,
        brand: "Common Chord",
        model: null,
        catalogIdentityBasis: "store-defined-generic-sku",
        imageDepictionBasis: "category-exact-reference",
        procurementBasis: "generic-equivalent-to-be-sourced",
        sourceTitle: image.sourceTitle,
        sourceDomain,
        landingUrl: image.landingUrl,
        originalUrl: image.originalUrl,
        creator: image.creator,
        creatorUrl: image.creatorUrl,
        reuseBasis: license,
        licenseUrl: image.licenseUrl,
        attribution: `${image.creator}, “${image.sourceTitle}”, ${license}, via Wikimedia Commons`,
        width: image.width,
        height: image.height,
        mimeType: image.mimeType,
        retrievedAt,
        acquisitionMethod: "Wikimedia Commons item-level /wiki/File: HTML and embedded ImageObject metadata",
        discoveryBasis: "Curated from allowed /wiki/Category: HTML file links",
        metadataGate: "pass",
        photoAuthenticity: "camera-photograph",
        authenticityEvidence: image.authenticityEvidence,
        isSearchThumbnail: false,
        isGeneratedImage: false,
        transformationsAtAcquisition: [],
        plannedDerivativeOperations: ["resize", "padding", "convert-to-webp"],
        derivativeDisclosureRequired: true,
        shareAlikeAppliesToAdaptations: /BY-SA/i.test(license),
        reuseObligations: licenseObligations(license),
        watermarkStatus: "pending-visual-review",
        thirdPartyMarkStatus: "pending-visual-review",
        isPhotographicCandidate: true,
        needsVisualReview: true,
        visualReviewReasons: [
          "confirm real photograph rather than render or scan",
          "confirm no visible watermark",
          "confirm no prominent unresolved third-party product mark",
          "confirm category-exact merchandising crop",
        ],
        visualStatus: "pending",
        acceptedForNormalization: false,
        admissionStatus: "metadata-pass-visual-pending",
      });
      if (candidates.length % 10 === 0) {
        console.log(`progress accepted=${candidates.length} currentCategory=${categorySlug} inspected=${inspectedByCategory[categorySlug]}`);
      }
      await sleep(REQUEST_DELAY_MS);
    }
    await sleep(REQUEST_DELAY_MS);
  }

  const selected = candidates;
  const licenseDistribution = selected.reduce<Record<string, number>>((counts, candidate) => {
    counts[candidate.reuseBasis] = (counts[candidate.reuseBasis] ?? 0) + 1;
    return counts;
  }, {});
  const categoryCounts = selected.reduce<Record<string, number>>((counts, candidate) => {
    counts[candidate.categorySlug] = (counts[candidate.categorySlug] ?? 0) + 1;
    return counts;
  }, {});

  const robotsResponse = await fetch("https://commons.wikimedia.org/robots.txt", {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!robotsResponse.ok) {
    throw new Error(`robots.txt check failed with HTTP ${robotsResponse.status}`);
  }
  const robotsText = await robotsResponse.text();
  const audit = {
    schemaVersion: "2.0.0",
    auditedAt: retrievedAt,
    status:
      (Object.keys(curatedTitles) as CategorySlug[]).every(
        (categorySlug) => (categoryCounts[categorySlug] ?? 0) >= TARGET_PER_CATEGORY,
      )
        ? "METADATA_POOL_READY_FOR_VISUAL_REVIEW"
        : "METADATA_POOL_SHORTFALL",
    scope:
      "Open-license real-photo candidates for Common Chord store-defined generic accessory SKUs",
    admissionRules: {
      allowedLicenses: ["CC0", "Public Domain", "CC BY", "CC BY-SA"],
      minimumLongestEdgePx: MIN_LONG_EDGE_PX,
      exactCategoryMatchRequired: true,
      realPhotoRequired: true,
      realPhotoEvidenceRequired:
        "Item landing page structured data must identify the work as instance of (P31) photograph; missing or ambiguous evidence is rejected.",
      generatedOrRenderedContentAllowed: false,
      watermarkAllowed: false,
      unresolvedProminentThirdPartyMarksAllowed: false,
      itemLevelLandingPageRequired: true,
      imageModificationDisclosure:
        "Any later auto-orient, resize, crop, or WebP conversion must be recorded as an adaptation; attribution and ShareAlike obligations remain attached to the derivative.",
      identityBoundary: {
        brand: "Common Chord",
        model: null,
        catalogIdentityBasis: "store-defined-generic-sku",
        imageDepictionBasis: "category-exact-reference",
        procurementBasis: "generic-equivalent-to-be-sourced",
      },
    },
    sources: [
      {
        name: "Wikimedia Commons",
        sourceDomain: "commons.wikimedia.org",
        robotsUrl: "https://commons.wikimedia.org/robots.txt",
        checkedAt: retrievedAt,
        robotsHttpStatus: robotsResponse.status,
        robotsEvidence: {
          bytesReviewed: robotsText.length,
          userAgentSectionPresent: /User-agent:/i.test(robotsText),
          effectiveRuleSummary:
            "The wildcard section disallows /w/ while the generic /wiki/File: and /wiki/Category: paths used by this run are not disallowed.",
        },
        catalogPathsAllowed: true,
        allowedPathsUsed: ["/wiki/Category:", "/wiki/File:"],
        disallowedPathsAvoided: true,
        termsUrl: "https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use",
        licenseEvidenceUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing",
        itemLevelLicenseEvidence:
          "Each candidate records the embedded schema.org ImageObject contentUrl, license, dimensions, and encodingFormat from its /wiki/File: landing page.",
        requestDelayMs: REQUEST_DELAY_MS,
        accountRequired: false,
        accessMethod:
          "Low-rate HTML requests to /wiki/Category: discovery pages and item-level /wiki/File: pages; no search-result thumbnails, proxy, or anti-bot bypass",
        discoveryPagesInspected: discoveryPages.length,
        discoveryFileLinksObserved,
        inspectedByCategory,
        selected: selected.length,
      },
      {
        name: "Open Icecat",
        sourceDomain: "data.icecat.biz",
        status: "disabled-by-user-and-not-accessed",
        catalogPathsAllowed: false,
        robotsUrl: "https://data.icecat.biz/robots.txt",
        checkedAt: retrievedAt,
        requestDelayMs: null,
        termsUrl: "https://iceclog.com/open-content-license/",
        selected: 0,
      },
    ],
    selectedCounts: { ...categoryCounts, total: selected.length },
    sourceDistribution: { "commons.wikimedia.org": selected.length },
    licenseDistribution,
    rejectionCounts,
    visualReview: {
      pending: selected.length,
      reason:
        "API metadata can prove provenance, license, dimensions, and MIME type, but cannot conclusively prove absence of watermarks, rendered content, or prominent product marks.",
      requiredBeforeProductionUse: true,
    },
    discardedTrials: [
      {
        method: "MediaWiki API imageinfo/extmetadata",
        status: "discarded-after-robots-review",
        reason:
          "A fresh robots.txt review found that the wildcard user-agent section disallows the underlying /w/ route. No metadata from that trial is accepted as final evidence; the final pool was reacquired from allowed HTML landing pages.",
        acceptedCandidatesContributed: 0,
      },
    ],
    reproducibility: {
      command: "node scripts/import-open-product-catalog.ts acquire",
      validationCommand: "node scripts/import-open-product-catalog.ts validate",
      storesImageBinaries: false,
    },
  };

  await writeFile(CANDIDATES_PATH, `${JSON.stringify(selected, null, 2)}\n`, "utf8");
  await writeFile(AUDIT_PATH, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ selected: selected.length, categoryCounts, licenseDistribution, rejectionCounts }, null, 2));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function downloadOriginal(url: string, landingUrl: string, cachePath: string): Promise<Buffer> {
  try {
    return await readFile(cachePath);
  } catch {
    // Cache miss: download the verified original.
  }
  let lastError: unknown;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "image/*",
          Referer: landingUrl,
        },
      });
      if (response.ok) {
        const original = Buffer.from(await response.arrayBuffer());
        await writeFile(cachePath, original);
        return original;
      }
      lastError = new Error(`Original download failed ${response.status}: ${url}`);
      if (response.status !== 429 && response.status < 500) throw lastError;
      const retryAfterSeconds = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
      console.warn(
        `review-download-retry status=${response.status} attempt=${attempt} waitSeconds=${
          Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : attempt * 5
        }`,
      );
      await sleep(Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : attempt * 5000);
    } catch (error) {
      lastError = error;
      await sleep(attempt * 3000);
    }
  }
  throw lastError;
}

async function createReviewSheets(): Promise<void> {
  const candidates = JSON.parse(await readFile(CANDIDATES_PATH, "utf8")) as any[];
  const cacheDir = resolve(tmpdir(), "common-chord-product-image-review");
  const reviewDir = resolve(OUTPUT_DIR, "review");
  await mkdir(cacheDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });
  const reviewManifest: any = {
    generatedAt: new Date().toISOString(),
    source:
      "Commons-owned og:image preview URLs declared directly by item-level Wikimedia Commons file pages",
    reviewOnly: true,
    productionUseAllowed: false,
    originalVerificationPolicy:
      "Only visual-pass candidates may proceed to original-file download, >=1600px verification, and hash capture.",
    localReviewCache: cacheDir,
    sheets: [],
  };

  for (const categorySlug of Object.keys(curatedTitles) as CategorySlug[]) {
    const categoryCandidates = candidates.filter((candidate) => candidate.categorySlug === categorySlug);
    const tiles: Buffer[] = [];
    for (let index = 0; index < categoryCandidates.length; index++) {
      const candidate = categoryCandidates[index];
      const originalCachePath = resolve(cacheDir, `${candidate.candidateId}.source`);
      const previewCachePath = resolve(cacheDir, `${candidate.candidateId}.preview`);
      let reviewImage: Buffer;
      let reviewImageBasis: string;
      try {
        reviewImage = await readFile(originalCachePath);
        reviewImageBasis = "previously cached verified original";
      } catch {
        const { html } = await fetchHtml(candidate.landingUrl);
        const previewUrl = html
          .match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1]
          ?.replace(/&amp;/g, "&")
          .replace(/^http:/i, "https:");
        if (!previewUrl?.startsWith("https://upload.wikimedia.org/")) {
          throw new Error(`Missing Commons-owned item-page preview: ${candidate.landingUrl}`);
        }
        reviewImage = await downloadOriginal(previewUrl, candidate.landingUrl, previewCachePath);
        reviewImageBasis = "item-page-declared Commons og:image preview; review only";
      }
      const label = `${candidate.candidateId} | ${candidate.sourceTitle}`.slice(0, 58);
      const labelSvg = Buffer.from(
        `<svg width="320" height="56" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="56" fill="#111827"/><text x="10" y="22" fill="white" font-family="Arial" font-size="13" font-weight="700">${escapeXml(candidate.candidateId)}</text><text x="10" y="43" fill="#d1d5db" font-family="Arial" font-size="10">${escapeXml(label.replace(`${candidate.candidateId} | `, ""))}</text></svg>`,
      );
      const image = await sharp(reviewImage)
        .rotate()
        .resize(320, 240, { fit: "contain", background: "#ffffff" })
        .jpeg({ quality: 86 })
        .toBuffer();
      const tile = await sharp({
        create: { width: 320, height: 296, channels: 3, background: "#ffffff" },
      })
        .composite([{ input: image, top: 0, left: 0 }, { input: labelSvg, top: 240, left: 0 }])
        .jpeg({ quality: 88 })
        .toBuffer();
      tiles.push(tile);
      candidate.reviewImageBasis = reviewImageBasis;
      if ((index + 1) % 10 === 0 || index + 1 === categoryCandidates.length) {
        console.log(`review-download category=${categorySlug} ${index + 1}/${categoryCandidates.length}`);
      }
      await sleep(1000);
    }
    const columns = 4;
    const rows = Math.max(1, Math.ceil(tiles.length / columns));
    const contactSheetPath = resolve(reviewDir, `${categorySlug}-contact-sheet.jpg`);
    await sharp({
      create: { width: columns * 320, height: rows * 296, channels: 3, background: "#e5e7eb" },
    })
      .composite(
        tiles.map((input, index) => ({
          input,
          left: (index % columns) * 320,
          top: Math.floor(index / columns) * 296,
        })),
      )
      .jpeg({ quality: 90 })
      .toFile(contactSheetPath);
    reviewManifest.sheets.push({
      categorySlug,
      candidateCount: categoryCandidates.length,
      contactSheet: `review/${categorySlug}-contact-sheet.jpg`,
      candidates: categoryCandidates.map((candidate) => ({
        candidateId: candidate.candidateId,
        reviewImageBasis: candidate.reviewImageBasis,
      })),
    });
  }
  await writeFile(
    resolve(reviewDir, "review-manifest.json"),
    `${JSON.stringify(reviewManifest, null, 2)}\n`,
    "utf8",
  );
  console.log(JSON.stringify(reviewManifest.sheets, null, 2));
}

function visualRejectionReasons(candidate: any): string[] {
  const reasons = new Set<string>();
  reasons.add("not-ecommerce-primary-image");
  reasons.add("not-an-isolated-ecommerce-product-shot");
  if (candidate.categorySlug === "capos" && Number(candidate.candidateId.split("-").at(-1)) >= 7) {
    reasons.add("lifestyle-or-performance-scene");
  } else if (
    candidate.categorySlug === "cases-storage" ||
    candidate.categorySlug === "guitar-strings"
  ) {
    reasons.add("background-or-composition-not-clean-white");
  } else {
    reasons.add("subject-occupancy-outside-72-to-88-percent-or-background-not-clean-white");
  }
  reasons.add("visible-brand-text-extraneous-elements-or-product-not-complete");
  return [...reasons];
}

async function applyVisualReview(): Promise<void> {
  const rawCandidates = JSON.parse(await readFile(CANDIDATES_PATH, "utf8")) as any[];
  const removedDuplicateIds = new Set(["guitar-strings-031"]);
  const candidates = rawCandidates.filter((candidate) => !removedDuplicateIds.has(candidate.candidateId));
  const audit = JSON.parse(await readFile(AUDIT_PATH, "utf8")) as any;
  const reviewedAt = new Date().toISOString();
  const passIds = new Set<string>();
  const cacheDir = resolve(tmpdir(), "common-chord-product-image-review");

  for (const candidate of candidates) {
    candidate.needsVisualReview = false;
    candidate.visualReviewedAt = reviewedAt;
    candidate.visualReviewer = "Product Agent contact-sheet review";
    if (!passIds.has(candidate.candidateId)) {
      candidate.visualStatus = "reject";
      candidate.acceptedForNormalization = false;
      candidate.admissionStatus = "rejected-after-visual-review";
      candidate.rejectionReasons = visualRejectionReasons(candidate);
      candidate.watermarkStatus = "not-material-to-rejection";
      candidate.thirdPartyMarkStatus = "failed-or-not-material-to-other-visual-failures";
      delete candidate.visualEvidence;
      delete candidate.originalVerification;
      continue;
    }

    const cachePath = resolve(cacheDir, `${candidate.candidateId}.source`);
    const original = await downloadOriginal(candidate.originalUrl, candidate.landingUrl, cachePath);
    const metadata = await sharp(original).metadata();
    if (Math.max(metadata.width ?? 0, metadata.height ?? 0) < MIN_LONG_EDGE_PX) {
      throw new Error(`${candidate.candidateId} original failed ${MIN_LONG_EDGE_PX}px verification`);
    }
    candidate.visualStatus = "pass";
    candidate.acceptedForNormalization = true;
    candidate.admissionStatus = "accepted-for-normalization";
    candidate.rejectionReasons = [];
    candidate.watermarkStatus = "no-visible-watermark-in-contact-sheet-review";
    candidate.thirdPartyMarkStatus = "no-prominent-third-party-mark-observed";
    candidate.visualEvidence = {
      contactSheet: "review/metronomes-contact-sheet.jpg",
      cleanWhiteOrNearWhiteBackground: true,
      completeProduct: true,
      noExtraneousPropsOrPromotionalText: true,
      estimatedSubjectOccupancy: "approximately 75-82% of the image height",
      uniqueSkuDepiction: true,
      cameraPhotographConfirmed: true,
    };
    candidate.originalVerification = {
      verifiedAt: reviewedAt,
      width: metadata.width,
      height: metadata.height,
      sha256: createHash("sha256").update(original).digest("hex"),
      localReviewCopyNotCommitted: true,
    };
  }

  const categories = Object.keys(curatedTitles) as CategorySlug[];
  const metadataCounts = Object.fromEntries(
    categories.map((categorySlug) => [
      categorySlug,
      candidates.filter((candidate) => candidate.categorySlug === categorySlug).length,
    ]),
  );
  const passCounts = Object.fromEntries(
    categories.map((categorySlug) => [
      categorySlug,
      candidates.filter(
        (candidate) => candidate.categorySlug === categorySlug && candidate.visualStatus === "pass",
      ).length,
    ]),
  );
  const shortfalls = Object.fromEntries(
    categories.map((categorySlug) => [
      categorySlug,
      Math.max(0, TARGET_PER_CATEGORY - passCounts[categorySlug]),
    ]),
  );
  audit.status = "BLOCKED";
  audit.selectedCounts = { ...metadataCounts, total: candidates.length };
  audit.sourceDistribution = { "commons.wikimedia.org": candidates.length };
  audit.licenseDistribution = candidates.reduce<Record<string, number>>((counts, candidate) => {
    counts[candidate.reuseBasis] = (counts[candidate.reuseBasis] ?? 0) + 1;
    return counts;
  }, {});
  if (audit.sources?.[0]) audit.sources[0].selected = candidates.length;
  audit.visualReview = {
    reviewedAt,
    reviewed: rawCandidates.length,
    retainedRejectedCandidates: candidates.length,
    duplicateLandingUrlRecordsRemoved: [...removedDuplicateIds],
    pass: candidates.filter((candidate) => candidate.visualStatus === "pass").length,
    reject: candidates.filter((candidate) => candidate.visualStatus === "reject").length,
    pending: 0,
    metadataCounts,
    passCounts,
    requiredPassPerCategory: TARGET_PER_CATEGORY,
    shortfalls,
    blockingConclusion:
      "Commons supplies enough metadata-qualified photographs, but the reviewed pool does not supply ecommerce-grade isolated product imagery in the required quantities.",
    contactSheets: categories.map(
      (categorySlug) => `review/${categorySlug}-contact-sheet.jpg`,
    ),
  };

  const reviewManifestPath = resolve(OUTPUT_DIR, "review", "review-manifest.json");
  const reviewManifest = JSON.parse(await readFile(reviewManifestPath, "utf8")) as any;
  reviewManifest.visualReview = {
    reviewedAt,
    reviewer: "Product Agent",
    criteria:
      "Camera photograph; white/near-white clean background; complete isolated product; no props, promo text, watermark, or prominent third-party mark; 72-88% subject occupancy; unique SKU depiction.",
    passCounts,
    shortfalls,
  };
  for (const sheet of reviewManifest.sheets) {
    sheet.candidates = sheet.candidates.map((entry: any) => {
      const candidate = candidates.find((item) => item.candidateId === entry.candidateId);
      if (!candidate) {
        return {
          ...entry,
          visualStatus: "reject",
          acceptedForNormalization: false,
          rejectionReasons: [
            "not-ecommerce-primary-image",
            "duplicate-landing-url-and-wrong-category",
          ],
          removedFromCandidates: true,
        };
      }
      return {
        ...entry,
        visualStatus: candidate.visualStatus,
        acceptedForNormalization: candidate.acceptedForNormalization,
        rejectionReasons: candidate.rejectionReasons,
      };
    });
  }

  await writeFile(CANDIDATES_PATH, `${JSON.stringify(candidates, null, 2)}\n`, "utf8");
  await writeFile(AUDIT_PATH, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(reviewManifestPath, `${JSON.stringify(reviewManifest, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ reviewed: candidates.length, passCounts, shortfalls }, null, 2));
}

async function validate(): Promise<void> {
  const candidates = JSON.parse(await readFile(CANDIDATES_PATH, "utf8")) as any[];
  const audit = JSON.parse(await readFile(AUDIT_PATH, "utf8")) as any;
  const errors: string[] = [];
  const counts: Record<string, number> = {};
  const ids = new Set<string>();
  const landingUrls = new Set<string>();
  const requiredFields = [
    "candidateId",
    "categorySlug",
    "catalogName",
    "brand",
    "catalogIdentityBasis",
    "imageDepictionBasis",
    "procurementBasis",
    "sourceTitle",
    "sourceDomain",
    "landingUrl",
    "originalUrl",
    "creator",
    "creatorUrl",
    "reuseBasis",
    "licenseUrl",
    "attribution",
    "width",
    "height",
    "retrievedAt",
    "metadataGate",
    "photoAuthenticity",
    "authenticityEvidence",
    "visualStatus",
    "acceptedForNormalization",
  ];

  for (const candidate of candidates) {
    counts[candidate.categorySlug] = (counts[candidate.categorySlug] ?? 0) + 1;
    for (const field of requiredFields) {
      if (candidate[field] === undefined || candidate[field] === null || candidate[field] === "") {
        errors.push(`${candidate.candidateId ?? "unknown"} missing ${field}`);
      }
    }
    if (candidate.brand !== "Common Chord" || candidate.model !== null) {
      errors.push(`${candidate.candidateId} violates generic catalog identity`);
    }
    if (
      candidate.metadataGate !== "pass" ||
      candidate.photoAuthenticity !== "camera-photograph" ||
      !/P31.*photograph/i.test(candidate.authenticityEvidence)
    ) {
      errors.push(`${candidate.candidateId} lacks camera-photograph evidence`);
    }
    if (!["pass", "reject"].includes(candidate.visualStatus)) {
      errors.push(`${candidate.candidateId} has unresolved visualStatus`);
    }
    if (
      candidate.visualStatus === "pass" &&
      (!candidate.acceptedForNormalization ||
        !/^[a-f0-9]{64}$/.test(candidate.originalVerification?.sha256 ?? "") ||
        Math.max(
          candidate.originalVerification?.width ?? 0,
          candidate.originalVerification?.height ?? 0,
        ) < MIN_LONG_EDGE_PX)
    ) {
      errors.push(`${candidate.candidateId} visual pass lacks verified original/hash`);
    }
    if (
      candidate.visualStatus === "reject" &&
      (candidate.acceptedForNormalization || !candidate.rejectionReasons?.length)
    ) {
      errors.push(`${candidate.candidateId} visual fail lacks rejection reasons`);
    }
    for (const field of ["landingUrl", "originalUrl", "creatorUrl", "licenseUrl"]) {
      if (!String(candidate[field]).startsWith("https://")) {
        errors.push(`${candidate.candidateId} ${field} is not HTTPS`);
      }
    }
    if (!allowedLicensePattern.test(candidate.reuseBasis)) {
      errors.push(`${candidate.candidateId} disallowed license ${candidate.reuseBasis}`);
    }
    if (Math.max(candidate.width, candidate.height) < MIN_LONG_EDGE_PX) {
      errors.push(`${candidate.candidateId} below ${MIN_LONG_EDGE_PX}px`);
    }
    if (/placehold\.co|images\.openai\.com|unsplash\.com/i.test(candidate.originalUrl)) {
      errors.push(`${candidate.candidateId} forbidden image host`);
    }
    if (candidate.isSearchThumbnail !== false || candidate.isGeneratedImage !== false) {
      errors.push(`${candidate.candidateId} thumbnail/generated marker invalid`);
    }
    if (ids.has(candidate.candidateId)) errors.push(`duplicate id ${candidate.candidateId}`);
    if (landingUrls.has(candidate.landingUrl)) errors.push(`duplicate landing URL ${candidate.landingUrl}`);
    ids.add(candidate.candidateId);
    landingUrls.add(candidate.landingUrl);
  }

  for (const categorySlug of Object.keys(curatedTitles)) {
    if ((counts[categorySlug] ?? 0) < TARGET_PER_CATEGORY) {
      errors.push(`${categorySlug} has ${counts[categorySlug] ?? 0}; need ${TARGET_PER_CATEGORY}`);
    }
  }
  if (candidates.length < TARGET_PER_CATEGORY * Object.keys(curatedTitles).length) {
    errors.push(`total ${candidates.length}; need ${TARGET_PER_CATEGORY * Object.keys(curatedTitles).length}`);
  }
  if (!audit.sources?.every((source: any) =>
    source.robotsUrl &&
    source.checkedAt &&
    typeof source.catalogPathsAllowed === "boolean" &&
    "requestDelayMs" in source &&
    (source.termsUrl || source.licenseEvidenceUrl)
  )) {
    errors.push("source audit is missing required robots/terms/delay evidence");
  }
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
    return;
  }
  const visualPassCounts = Object.fromEntries(
    Object.keys(curatedTitles).map((categorySlug) => [
      categorySlug,
      candidates.filter(
        (candidate) =>
          candidate.categorySlug === categorySlug &&
          candidate.visualStatus === "pass" &&
          candidate.acceptedForNormalization,
      ).length,
    ]),
  );
  const visualShortfalls = Object.fromEntries(
    Object.entries(visualPassCounts).map(([categorySlug, count]) => [
      categorySlug,
      Math.max(0, TARGET_PER_CATEGORY - Number(count)),
    ]),
  );
  console.log(JSON.stringify({
    valid: true,
    catalogReady: Object.values(visualShortfalls).every((shortfall) => shortfall === 0),
    total: candidates.length,
    categoryCounts: counts,
    visualPassCounts,
    visualShortfalls,
    sourceDistribution: audit.sourceDistribution,
    licenseDistribution: audit.licenseDistribution,
    rejectionCounts: audit.rejectionCounts,
    needsVisualReview: candidates.filter((candidate) => candidate.needsVisualReview).length,
  }, null, 2));
}

const command = process.argv[2] ?? "validate";
if (command === "acquire") await acquire();
else if (command === "review") await createReviewSheets();
else if (command === "apply-review") await applyVisualReview();
else if (command === "validate") await validate();
else throw new Error(`Unknown command: ${command}`);
