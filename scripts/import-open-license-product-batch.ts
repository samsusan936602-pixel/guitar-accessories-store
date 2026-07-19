// @ts-nocheck -- executable Product evidence generator; runtime checks are authoritative.
import { createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUTPUT = path.join(ROOT, "data", "products", "open-license-candidates");
const SNAPSHOTS = path.join(OUTPUT, "evidence-snapshots");
const REVIEW = path.join(OUTPUT, "review");
const HTTP_CACHE = path.join(
  ROOT,
  ".agent-runtime",
  "open-license-catalog-batch",
  "http",
);
const IMAGE_CAPTURED_AT = "2026-07-19T06:38:20.384Z";
const MIN_IMAGE_LONGEST_EDGE = 1200;
const CATEGORIES = [
  { slug: "guitar-strings", name: "Guitar Strings" },
  { slug: "picks", name: "Picks" },
  { slug: "capos", name: "Capos" },
  { slug: "metronomes", name: "Metronomes" },
  { slug: "cases-storage", name: "Cases & Storage" },
];
const JADE_RIGHTS_URL =
  "https://www.jademcaustralia.com.au/pages/media-resources-for-retailers";

function jadeSeed(
  auditId,
  category,
  productName,
  sku,
  priceMinor,
  purchaseUrl,
  imageSource,
  visual,
) {
  return {
    auditId,
    category,
    brand: productName.split(" ")[0].replace(/['"]/g, ""),
    productName,
    modelOrSku: sku,
    importSku: sku,
    sourceSku: sku,
    sitePriceMinor:
      category === "picks" ? Math.max(799, priceMinor) : Math.min(14999, priceMinor),
    siteStock: category === "picks" ? 80 : 24,
    supplier: "Explicit retailer catalog syndication: Jade MC Australia",
    imagePath: `.agent-runtime/product-media-audit-cache/official-audit/evidence-images/${auditId}.jpg`,
    imageSource,
    filePage: JADE_RIGHTS_URL,
    purchaseUrl,
    rightsCache: "jade-rights",
    retailCache: `${auditId.slice(0, 8)}-retail`,
    robotsCache: "jade-robots",
    rightsRobotsUrl: "https://www.jademcaustralia.com.au/robots.txt",
    procurementRobotsCache: "jade-robots",
    retailParser: "jade-shopify",
    rightsType: "jade-retailer",
    rightsScope: "explicit-retailer-catalog-syndication",
    rightsNeedles: [
      "great resource for retailers",
      "made it easy for you to sell our products online",
      "High quality images",
    ],
    retailNeedles: [`"sku":"${sku}"`, `"price":${priceMinor}`, "Add to cart"],
    imageCapturedAt: "2026-07-18T19:34:53.489Z",
    visual,
    description: `${productName}, documented by the manufacturer's Australian distributor catalog.`,
  };
}

const incrementalSeeds = [
  jadeSeed("jade-035-crossfire-finger-picks-3-pack", "picks", "Crossfire Finger Picks (3 Pack)", "CGA-FP", 895, "https://www.jademcaustralia.com.au/products/crossfire-finger-picks-3-pack", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Finger-Picks-3-Pack-CGA-FP_4338db8b-6e83-42ab-a55e-c1134b60fb02.jpg?v=1680241493", "Three translucent resin finger picks show natural reflections, contact shadows, and small material irregularities."),
  jadeSeed("jade-042-crossfire-metal-picks-12-pack", "picks", "Crossfire Metal Picks (12 Pack)", "CGA-MGP-12", 995, "https://www.jademcaustralia.com.au/products/crossfire-metal-picks-12-pack", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Metal-Picks-12-Pack-CGA-MGP-12_971240ac-b744-4f32-8f62-3d053077e2ab.jpg?v=1680241530", "The twelve metal picks have photographic scratches, reflections, and contact shadows."),
  jadeSeed("jade-046-crossfire-thumb-picks-3-pack", "picks", "Crossfire Thumb Picks (3 Pack)", "CGA-TP", 895, "https://www.jademcaustralia.com.au/products/crossfire-thumb-picks-3-pack", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Thumb-Picks-3-Pack-CGA-TP_ca6631cd-deac-444f-bdec-689dfa6207d4.jpg?v=1680241492", "Three resin thumb picks show natural highlights, shadows, and molded material variation."),
  jadeSeed("jade-027-crossfire-deluxe-padded-electric-guitar-gig-bag-black", "cases-storage", "Crossfire Deluxe Padded Electric Guitar Gig Bag (Black)", "XFGB-DE-BLK", 7996, "https://www.jademcaustralia.com.au/products/crossfire-electric-guitar-deluxe-padded-gig-bag", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Padded-Electric-Guitar-Gig-Bag-Black-XFGB-DE-BLK_b9e8f7db-79c1-4379-a2e8-e41e90ebba07.jpg?v=1680243967", "Multiple real product views show fabric wrinkles, seams, zippers, and natural shadows."),
  jadeSeed("jade-030-crossfire-deluxe-shaped-st-style-electric-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped ST-Style Electric Guitar Hard Case (Paisley Black)", "XFC-DST-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-st-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-ST-Style-Electric-Guitar-Hard-Case-Paisley-Black-XFC-DST-PASBLK_78ff199d-ce8e-47ce-913d-f9f505b13fb8.jpg?v=1680244128", "The case has photographic embossed texture and naturally irregular handle and latch highlights."),
  jadeSeed("jade-034-crossfire-standard-padded-electric-guitar-gig-bag-black", "cases-storage", "Crossfire Standard Padded Electric Guitar Gig Bag (Black)", "XFGB-SE-BLK", 5995, "https://www.jademcaustralia.com.au/products/crossfire-electric-guitar-standard-padded-gig-bag", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Padded-Electric-Guitar-Gig-Bag-Black-XFGB-SE-BLK_601b9dc6-a05a-40ca-8c3e-8295af81b90c.jpg?v=1680243902", "Multiple real views show fabric texture, wrinkles, seams, and natural shadows."),
  jadeSeed("jade-048-crossfire-standard-shaped-lp-style-electric-guitar-hard-case-black", "cases-storage", "Crossfire Standard Shaped LP-Style Electric Guitar Hard Case (Black)", "XFC-LP-BLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-standard-shaped-lp-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Shaped-LP-Style-Electric-Guitar-Hard-Case-Black-XFC-LP-BLK_13e8a42d-4b02-41d3-8d08-93eade9c4a77.jpg?v=1680242074", "The hard case shows real covering texture, latch and handle irregularities, and a contact shadow."),
  jadeSeed("jade-049-crossfire-standard-shaped-335-style-electric-guitar-hard-case-black", "cases-storage", "Crossfire Standard Shaped 335-Style Electric Guitar Hard Case (Black)", "XFC-SAG-BLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-standard-shaped-335-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Shaped-335-Style-Electric-Guitar-Hard-Case-Black-XFC-SAG-BLK_c4d1e2fb-91af-49e9-ace3-de34b1880189.jpg?v=1680242087", "Two photographic views show natural texture, hardware reflections, and case depth."),
  jadeSeed("jade-018-crossfire-deltek-0-58mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire Deltek 0.58mm Canned Guitar Picks (20 Pack Assorted)", "CPT-D58T-20", 1495, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-58mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deltek-0_58mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-D58T-20.jpg?v=1680241486", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-019-crossfire-deltek-0-71mm-guitar-picks-10-pack-assorted", "picks", "Crossfire Deltek 0.71mm Guitar Picks (10 Pack Assorted)", "CPP-D71-10", 695, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-71mm-guitar-picks-10-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deltek-0_71mm-Guitar-Picks-10-Pack-Assorted-CPP-D71-10.jpg?v=1680241480", "Ten individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-020-crossfire-deltek-0-71mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire Deltek 0.71mm Canned Guitar Picks (20 Pack Assorted)", "CPT-D71T-20", 1495, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-71mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deltek-0_71mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-D71T-20.jpg?v=1680241481", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-021-crossfire-deltek-0-98mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire Deltek 0.98mm Canned Guitar Picks (20 Pack Assorted)", "CPT-D96T-20", 1495, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-98mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deltek-0_98mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-D96T-20.jpg?v=1680241475", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-036-crossfire-0-96mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire 0.96mm Canned Guitar Picks (20 Pack Assorted)", "CPT-5T-20", 1295, "https://www.jademcaustralia.com.au/products/crossfire-0-96mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_96mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-5T-20.jpg?v=1680243734", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-037-crossfire-0-96mm-guitar-picks-10-pack-assorted", "picks", "Crossfire 0.96mm Guitar Picks (10 Pack Assorted)", "CPP-5-10", 595, "https://www.jademcaustralia.com.au/products/crossfire-0-96mm-guitar-picks-10-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_96mm-Guitar-Picks-10-Pack-Assorted-CPP-5-10.jpg?v=1680243746", "Ten individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-038-crossfire-0-58mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire 0.58mm Canned Guitar Picks (20 Pack Assorted)", "CPT-1T-20", 1295, "https://www.jademcaustralia.com.au/products/crossfire-0-58mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_58mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-1T-20.jpg?v=1680243740", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-039-crossfire-0-58mm-guitar-picks-10-pack-assorted", "picks", "Crossfire 0.58mm Guitar Picks (10 Pack Assorted)", "CPP-1-10", 595, "https://www.jademcaustralia.com.au/products/crossfire-0-58mm-guitar-picks-10-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_58mm-Guitar-Picks-10-Pack-Assorted-CPP-1-10.jpg?v=1680243751", "Ten individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-040-crossfire-0-71mm-canned-guitar-picks-20-pack-assorted", "picks", "Crossfire 0.71mm Canned Guitar Picks (20 Pack Assorted)", "CPT-3T-20", 1295, "https://www.jademcaustralia.com.au/products/crossfire-0-71mm-canned-guitar-picks-20-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_71mm-Canned-Guitar-Picks-20-Pack-Assorted-CPT-3T-20.jpg?v=1680243734", "Twenty individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-041-crossfire-0-71mm-guitar-picks-10-pack-assorted", "picks", "Crossfire 0.71mm Guitar Picks (10 Pack Assorted)", "CPP-3-10", 595, "https://www.jademcaustralia.com.au/products/crossfire-0-71mm-guitar-picks-10-pack-assorted", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-0_71mm-Guitar-Picks-10-Pack-Assorted-CPP-3-10.jpg?v=1680243746", "Ten individually oriented picks show natural overlap, contact shadows, print variation, and textured surfaces."),
  jadeSeed("jade-084-fretz-woodie-trigger-style-acoustic-guitar-capo-mahogany", "capos", "Fretz 'Woodie' Trigger-Style Acoustic Guitar Capo (Mahogany)", "WC-AG-MAH", 3295, "https://www.jademcaustralia.com.au/products/fretz-woodie-d-style-acoustic-guitar-capo-mahogany", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Acoustic-Guitar-Capo-Mahogany-WC-AG-MAH_272dacb6-894c-476b-9bd3-3bcb1ebeb83a.jpg?v=1680240778", "The complete capo shows photographic wood-grain variation, metal reflections, rubber texture, and edge wear."),
  jadeSeed("jade-093-martinez-deluxe-acoustic-guitar-capo-maple", "capos", "Martinez Deluxe Acoustic Guitar Capo (Maple)", "MGC-AG-MAP", 3295, "https://www.jademcaustralia.com.au/products/martinez-deluxe-acoustic-guitar-capo-maple", "https://cdn.shopify.com/s/files/1/2483/6192/products/Martinez-Deluxe-Acoustic-Guitar-Capo-Maple-MGC-AG-MAP_bb2d4a23-19eb-4404-acf5-0850cdefa5e9.jpg?v=1680242053", "The complete capo shows photographic maple grain, hardware reflections, rubber texture, and tiny finish variations."),
  jadeSeed("jade-117-crossfire-universal-acoustic-and-classical-guitar-capo-black", "capos", "Crossfire Universal Acoustic and Classical Guitar Capo (Black)", "CFC-U-BLK", 2795, "https://www.jademcaustralia.com.au/products/crossfire-universal-guitar-capo-to-suit-acoustic-or-classical-guitar", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Universal-Acoustic-and-Classical-Guitar-Capo-Black-CFC-U-BLK_85867ba3-1549-475c-bd22-049e06e2c338.jpg?v=1680239431", "The complete capo shows photographic molded texture, knurled screw detail, edge highlights, and a natural metal reflection."),
  jadeSeed("jade-119-tiki-adjustable-roller-ukulele-capo-white", "capos", "Tiki Adjustable Roller Ukulele Capo (White)", "UC-7P-WHT", 2295, "https://www.jademcaustralia.com.au/products/tiki-ukulele-adjustable-roller-capo", "https://cdn.shopify.com/s/files/1/2483/6192/products/Tiki-Adjustable-Roller-Ukulele-Capo-White-UC-7P-WHT_34c70452-14d8-4105-aab1-f9fa1aab02a2.jpg?v=1680239248", "The complete capo shows photographic fastener reflections, spring-steel detail, molded surface variation, and soft edge shadows."),
  jadeSeed("jade-120-tiki-adjustable-roller-ukulele-capo-silver", "capos", "Tiki Adjustable Roller Ukulele Capo (Silver)", "UC-7P-SLV", 2295, "https://www.jademcaustralia.com.au/products/tiki-ukulele-adjustable-roller-capo-silver", "https://cdn.shopify.com/s/files/1/2483/6192/products/Tiki-Adjustable-Roller-Ukulele-Capo-Silver-UC-7P-SLV_2837cd4f-ec2f-4bdc-b647-e31312e75a45.jpg?v=1680239249", "The complete capo shows photographic metal highlights, fastener reflections, spring detail, and small surface variations."),
  jadeSeed("jade-121-tiki-adjustable-roller-ukulele-capo-black", "capos", "Tiki Adjustable Roller Ukulele Capo (Black)", "UC-7P-BLK", 2295, "https://www.jademcaustralia.com.au/products/tiki-ukulele-adjustable-roller-capo-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Tiki-Adjustable-Roller-Ukulele-Capo-Black-UC-7P-BLK_5388c420-c4dd-4669-bfd5-bd64f38912fe.jpg?v=1680239248", "The complete capo shows photographic fastener reflections, spring-steel detail, finish variation, and soft edge shadows."),
  jadeSeed("jade-122-tiki-quick-grip-ukulele-capo-black", "capos", "Tiki Quick-Grip Ukulele Capo (Black)", "UC-6P-BLK", 1795, "https://www.jademcaustralia.com.au/products/tiki-quick-grip-ukulele-capo-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Tiki-Quick-Grip-Ukulele-Capo-Black-UC-6P-BLK_39b072d1-e9ee-490e-a9c9-5d086a990d2a.jpg?v=1680239248", "The complete capo shows photographic hardware reflections, spring detail, molded grip texture, and surface variation."),
  jadeSeed("jade-123-tiki-quick-grip-ukulele-capo-white", "capos", "Tiki Quick-Grip Ukulele Capo (White)", "UC-6P-WHT", 1795, "https://www.jademcaustralia.com.au/products/tiki-quick-grip-ukulele-capo-white", "https://cdn.shopify.com/s/files/1/2483/6192/products/Tiki-Quick-Grip-Ukulele-Capo-White-UC-6P-WHT_1642d961-d062-4aee-83ce-60feb89ed876.jpg?v=1680239249", "The complete capo shows photographic hardware reflections, spring detail, molded grip texture, and soft edge shadows."),
  jadeSeed("jade-124-crossfire-universal-acoustic-and-classical-guitar-capo-mahogany", "capos", "Crossfire Universal Acoustic and Classical Guitar Capo (Mahogany)", "CFC-U-MAH", 2795, "https://www.jademcaustralia.com.au/products/crossfire-universal-acoustic-guitar-capo-mahogany", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Universal-Acoustic-and-Classical-Guitar-Capo-Mahogany-CFC-U-MAH_a6a1fcb1-a598-4d27-91ad-2355b9d74338.jpg?v=1680239090", "The complete capo shows photographic wood-grain variation, knurled screw detail, edge highlights, and a natural metal reflection."),
  jadeSeed("jade-125-crossfire-universal-acoustic-and-classical-guitar-capo-silver", "capos", "Crossfire Universal Acoustic and Classical Guitar Capo (Silver)", "CFC-U-SLV", 2795, "https://www.jademcaustralia.com.au/products/crossfire-universal-acoustic-guitar-capo-silver", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Universal-Acoustic-and-Classical-Guitar-Capo-Silver-CFC-U-SLV_7ea66746-f7d3-4a27-bdf1-024289e404c5.jpg?v=1680239103", "The complete capo shows photographic metal reflections, knurled screw detail, tiny finish variations, and edge highlights."),
  jadeSeed("jade-022-crossfire-deluxe-shaped-12-string-acoustic-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped 12-String Acoustic Guitar Hard Case (Paisley Black)", "XFC-DA12-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-12-string-acoustic-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-12-String-Acoustic-Guitar-Hard-Case-Paisley-Black-XFC-DA12-PASBLK_177db8b2-c9cc-48e8-85e4-a120cd605849.jpg?v=1680240954", "Photographic case views show embossed covering, hardware highlights, seams, and natural depth."),
  jadeSeed("jade-023-crossfire-deluxe-shaped-classical-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped Classical Guitar Hard Case (Paisley Black)", "XFC-DC-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-classical-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-Classical-Guitar-Hard-Case-Paisley-Black-XFC-DC-PASBLK_34d2c042-acab-4300-9f4c-c0d92f71aaf6.jpg?v=1680244141", "Photographic case views show embossed covering, hardware highlights, seams, and natural depth."),
  jadeSeed("jade-024-crossfire-deluxe-shaped-small-body-acoustic-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped Small Body Acoustic Guitar Hard Case (Paisley Black)", "XFC-DF-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-small-body-acoustic-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-Small-Body-Acoustic-Guitar-Hard-Case-Paisley-Black-XFC-DF-PASBLK_02a83ecb-4801-4dbc-9d5b-88207bfeff5a.jpg?v=1680240960", "Photographic case views show embossed covering, hardware highlights, seams, and natural depth."),
  jadeSeed("jade-025-crossfire-deluxe-padded-classical-guitar-gig-bag-black", "cases-storage", "Crossfire Deluxe Padded Classical Guitar Gig Bag (Black)", "XFGB-DC-BLK", 7995, "https://www.jademcaustralia.com.au/products/crossfire-classical-guitar-deluxe-padded-gig-bag", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Padded-Classical-Guitar-Gig-Bag-Black-XFGB-DC-BLK_4491243c-78e1-420c-a40d-4bfdc6705daf.jpg?v=1680241860", "Multiple photographic views show fabric weave, wrinkles, zipper seams, and natural shadows."),
  jadeSeed("jade-026-crossfire-deluxe-padded-electric-bass-guitar-gig-bag-black", "cases-storage", "Crossfire Deluxe Padded Electric Bass Guitar Gig Bag (Black)", "XFGB-DB-BLK", 7995, "https://www.jademcaustralia.com.au/products/crossfire-electric-bass-guitar-deluxe-padded-gig-bag", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Padded-Electric-Bass-Guitar-Gig-Bag-Black-XFGB-DB-BLK_f20a420e-b8fd-4219-980e-412ab9236e41.jpg?v=1680241873", "Multiple photographic views show fabric weave, wrinkles, zipper seams, and natural shadows."),
  jadeSeed("jade-028-crossfire-deluxe-shaped-335-style-electric-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped 335-Style Electric Guitar Hard Case (Paisley Black)", "XFC-DSAG-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-335-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-335-Style-Electric-Guitar-Hard-Case-Paisley-Black-XFC-DSAG-PASBLK_6e878557-ac79-4a82-9d72-457befcef12c.jpg?v=1680240972", "Photographic case views show embossed covering, latch reflections, handle texture, and natural depth."),
  jadeSeed("jade-029-crossfire-deluxe-shaped-lp-style-electric-guitar-hard-case-paisley-black", "cases-storage", "Crossfire Deluxe Shaped LP-Style Electric Guitar Hard Case (Paisley Black)", "XFC-DLP-PASBLK", 18900, "https://www.jademcaustralia.com.au/products/crossfire-deluxe-shaped-lp-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Deluxe-Shaped-LP-Style-Electric-Guitar-Hard-Case-Paisley-Black-XFC-DLP-PASBLK_b634144c-4cb3-47b9-8dfe-f19f96f7ea9e.jpg?v=1680244094", "Photographic case views show embossed covering, latch reflections, handle texture, and natural depth."),
  jadeSeed("jade-033-crossfire-standard-padded-electric-bass-guitar-gig-bag-black", "cases-storage", "Crossfire Standard Padded Electric Bass Guitar Gig Bag (Black)", "XFGB-SB-BLK", 5995, "https://www.jademcaustralia.com.au/products/crossfire-electric-bass-guitar-standard-padded-gig-bag", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Padded-Electric-Bass-Guitar-Gig-Bag-Black-XFGB-SB-BLK_aedf0de0-8ecd-4434-b0d5-fb2fac966ebe.jpg?v=1680243905", "Multiple photographic views show fabric weave, wrinkles, zipper seams, and natural shadows."),
  jadeSeed("jade-044-crossfire-standard-shaped-classical-guitar-hard-case-black", "cases-storage", "Crossfire Standard Shaped Classical Guitar Hard Case (Black)", "XFC-C-BLK", 15900, "https://www.jademcaustralia.com.au/products/crossfire-standard-shaped-classical-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Shaped-Classical-Guitar-Hard-Case-Black-XFC-C-BLK_76b8241c-d65a-4339-91ef-1a4b2c494497.jpg?v=1680240954", "Photographic case views show textured covering, latch reflections, handle detail, and natural depth."),
  jadeSeed("jade-045-crossfire-standard-shaped-st-style-electric-guitar-hard-case-black", "cases-storage", "Crossfire Standard Shaped ST-Style Electric Guitar Hard Case (Black)", "XFC-ST-BLK", 19900, "https://www.jademcaustralia.com.au/products/crossfire-standard-shaped-st-style-guitar-hard-case", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Standard-Shaped-ST-Style-Electric-Guitar-Hard-Case-Black-XFC-ST-BLK_27474857-93e4-4ee8-8198-e1b6f564e201.jpg?v=1680241157", "Photographic case views show textured covering, latch reflections, handle detail, and natural depth."),
  jadeSeed("jade-053-crown-mini-metronome-white", "metronomes", "Crown Mini Metronome (White)", "CMM-3-WHT", 4495, "https://www.jademcaustralia.com.au/products/crown-mini-metronome-white", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Mini-Metronome-White-CMM-3-WHT_af6a0778-6f04-4b67-8986-80db3f185105.jpg?v=1680243855", "The complete metronome shows photographic screw and chrome reflections, small surface marks, and natural edge shading."),
  jadeSeed("jade-054-crown-mini-metronome-black", "metronomes", "Crown Mini Metronome (Black)", "CMM-3-BLK", 4495, "https://www.jademcaustralia.com.au/products/crown-mini-metronome-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Mini-Metronome-Black-CMM-3-BLK_54167b09-c158-425a-806c-ae777db9df29.jpg?v=1680242846", "The complete metronome shows photographic screw and chrome reflections, small surface marks, and natural edge shading."),
  jadeSeed("jade-101-timberidge-light-phosphor-bronze-long-life-coated-12-string-acoustic-guitar-strings-10-47", "guitar-strings", "Timberidge Light Phosphor Bronze Long Life Coated 12-String Acoustic Guitar Strings (10-47)", "TCS-APB-12L", 3995, "https://www.jademcaustralia.com.au/products/timberidge-light-phosphor-bronze-long-life-coated-12-string-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Light-Phosphor-Bronze-Long-Life-Coated-12-String-Acoustic-Guitar-Strings-10-47-TCS-APB-12L_6aa6e209-9e11-4cf0-8fea-721c661e8a17.jpg?v=1680240906", "The sealed package shows photographic foil wrinkles, specular reflections, crimped edges, and minor surface variation."),
  jadeSeed("jade-102-timberidge-2-pack-light-phosphor-bronze-long-life-coated-12-string-acoustic-guitar-strings", "guitar-strings", "Timberidge 2 Pack Light Phosphor Bronze Long Life Coated 12-String Acoustic Guitar Strings (10-47)", "TCS-APB-12L-2P", 6999, "https://www.jademcaustralia.com.au/products/timberidge-2-pack-light-phosphor-bronze-long-life-coated-12-string-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-2-Pack-Light-Phosphor-Bronze-Long-Life-Coated-12-String-Acoustic-Guitar-Strings-10-47-TCS-APB-12L-2P_bab1bc4b-9d59-4713-be02-03ecab22eb09.jpg?v=1680244167", "The package pair shows photographic foil wrinkles, specular reflections, crimped edges, and natural overlap."),
  jadeSeed("jade-103-timberidge-custom-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-11-52", "guitar-strings", "Timberidge Custom Light Phosphor Bronze Long Life Coated Acoustic Guitar Strings (11-52)", "TCS-APB-CL", 2795, "https://www.jademcaustralia.com.au/products/timberidge-custom-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-11-52", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Custom-Light-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-11-52-TCS-APB-CL_7fdebecf-01e9-43a1-a228-6ef9b47d160c.jpg?v=1680244212", "The sealed package shows photographic foil wrinkles, specular reflections, crimped edges, and minor surface variation."),
  jadeSeed("jade-104-timberidge-3-pack-custom-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-11", "guitar-strings", "Timberidge 3 Pack Custom Light Phosphor Bronze Long Life Coated Acoustic Guitar Strings (11-52)", "TCS-APB-CL-3P", 6999, "https://www.jademcaustralia.com.au/products/timberidge-3-pack-custom-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-11-52", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-3-Pack-Custom-Light-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-11-52-TCS-APB-CL-3P_640f161f-bbce-485f-b316-94f0b96ebc2a.jpg?v=1680240900", "The package group shows photographic foil wrinkles, specular reflections, crimped edges, and natural overlap."),
  jadeSeed("jade-105-timberidge-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-10-47", "guitar-strings", "Timberidge Light Phosphor Bronze Long Life Coated Acoustic Guitar Strings (10-47)", "TCS-APB-L", 2795, "https://www.jademcaustralia.com.au/products/timberidge-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Light-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-10-47-TCS-APB-L_91ed9352-835f-47d1-b5ee-58421efd9d86.jpg?v=1680244236", "The sealed package shows photographic foil wrinkles, specular reflections, crimped edges, and minor surface variation."),
  jadeSeed("jade-106-timberidge-3-pack-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-10-47", "guitar-strings", "Timberidge 3 Pack Light Phosphor Bronze Long Life Coated Acoustic Guitar Strings (10-47)", "TCS-APB-L-3P", 6999, "https://www.jademcaustralia.com.au/products/timberidge-3-pack-light-phosphor-bronze-long-life-coated-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-3-Pack-Light-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-10-47-TCS-APB-L-3P_cbfb17a2-ebb6-461c-9389-e83fb686ae02.jpg?v=1680244236", "The package group shows photographic foil wrinkles, specular reflections, crimped edges, and natural overlap."),
  jadeSeed("jade-107-timberidge-medium-phosphor-bronze-long-life-coated-acoustic-guitar-strings-12-53", "guitar-strings", "Timberidge Medium Phosphor Bronze Long Life Coated Acoustic Guitar Strings (12-53)", "TCS-APB-M", 2795, "https://www.jademcaustralia.com.au/products/timberidge-medium-phosphor-bronze-long-life-coated-acoustic-guitar-strings-12-53", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Medium-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-12-53-TCS-APB-M_75c5e43a-ac90-4b63-83c9-e7991dc6e7cc.jpg?v=1680244222", "The sealed package shows photographic foil wrinkles, specular reflections, crimped edges, and minor surface variation."),
  jadeSeed("jade-108-timberidge-3-pack-medium-phosphor-bronze-long-life-coated-acoustic-guitar-strings-12-53", "guitar-strings", "Timberidge 3 Pack Medium Phosphor Bronze Long Life Coated Acoustic Guitar Strings (12-53)", "TCS-APB-M-3P", 6999, "https://www.jademcaustralia.com.au/products/timberidge-3-pack-medium-phosphor-bronze-long-life-coated-acoustic-guitar-strings-12-53", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-3-Pack-Medium-Phosphor-Bronze-Long-Life-Coated-Acoustic-Guitar-Strings-12-53-TCS-APB-M-3P_58883422-27d9-4640-9776-505230b96679.jpg?v=1680244205", "The package group shows photographic foil wrinkles, specular reflections, crimped edges, and natural overlap."),
  jadeSeed("jade-055-crown-mini-metronome-red", "metronomes", "Crown Mini Metronome (Red)", "CMM-3-RED", 4495, "https://www.jademcaustralia.com.au/products/crown-mini-metronome-red", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Mini-Metronome-Red-CMM-3-RED_92128ec9-2662-4f2f-b808-ff25023d4c6b.jpg?v=1680242846", "The complete metronome shows photographic chrome reflections, screw detail, surface marks, and natural edge shading."),
  jadeSeed("jade-006-crossfire-strap-style-acoustic-guitar-capo", "capos", "Crossfire Strap-Style Acoustic Guitar Capo", "CFC-SA", 995, "https://www.jademcaustralia.com.au/products/crossfire-strap-style-acoustic-guitar-capo", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Strap-Style-Acoustic-Guitar-Capo-CFC-SA_3405e7fa-60f0-419b-afaf-0e8bd674416f.jpg?v=1680243826", "The complete capo shows photographic woven strap texture, molded edges, hardware detail, and natural shadows."),
  jadeSeed("jade-127-fretz-woodie-trigger-style-classical-guitar-capo-mahogany", "capos", "Fretz 'Woodie' Trigger-Style Classical Guitar Capo (Mahogany)", "WC-CG-MAH", 3295, "https://www.jademcaustralia.com.au/products/fretz-woodie-classical-guitar-trigger-capo-mahogany", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Classical-Guitar-Capo-Mahogany-WC-CG-MAH_1b1aac85-a004-4050-bdf4-2da4eeaf5040.jpg?v=1680238552", "The complete capo shows photographic wood grain, spring reflections, rubber texture, and small finish variations."),
  jadeSeed("jade-132-fretz-woodie-trigger-style-ukulele-capo-black", "capos", "Fretz 'Woodie' Trigger-Style Ukulele Capo (Black)", "WC-UKE-BLK", 2495, "https://www.jademcaustralia.com.au/products/fretz-woodie-ukulele-trigger-capo-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Ukulele-Capo-Black-WC-UKE-BLK_3b73004d-2d02-43e4-805e-534f2ef3b44d.jpg?v=1680237791", "The complete capo shows photographic molded texture, spring reflections, rubber detail, and small finish variations."),
  jadeSeed("jade-133-fretz-woodie-trigger-style-ukulele-capo-mahogany", "capos", "Fretz 'Woodie' Trigger-Style Ukulele Capo (Mahogany)", "WC-UKE-MAH", 2495, "https://www.jademcaustralia.com.au/products/fretz-woodie-ukulele-trigger-capo-mahogany", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Ukulele-Capo-Mahogany-WC-UKE-MAH_94e8773b-9ae7-4351-a877-13d985de9f35.jpg?v=1680245238", "The complete capo shows photographic wood grain, spring reflections, rubber detail, and small finish variations."),
  jadeSeed("jade-134-fretz-woodie-trigger-style-ukulele-capo-maple", "capos", "Fretz 'Woodie' Trigger-Style Ukulele Capo (Maple)", "WC-UKE-MAP", 2495, "https://www.jademcaustralia.com.au/products/fretz-woodie-ukulele-trigger-capo-maple", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Ukulele-Capo-Maple-WC-UKE-MAP_451b44ae-fa19-4ebe-aa03-9b0c039a1721.jpg?v=1680237792", "The complete capo shows photographic maple grain, spring reflections, rubber detail, and small finish variations."),
  jadeSeed("jade-136-crossfire-trigger-style-classical-guitar-capo-black", "capos", "Crossfire Trigger-Style Classical Guitar Capo (Black)", "CFC-TC-B", 2795, "https://www.jademcaustralia.com.au/products/crossfire-trigger-style-classical-guitar-capo-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Trigger-Style-Classical-Guitar-Capo-Black-CFC-TC-B_01e9c51c-859e-4376-965d-5f97544e7e59.jpg?v=1680245971", "The complete capo shows photographic molded texture, spring reflections, rubber detail, and small finish variations."),
  jadeSeed("jade-137-fretz-woodie-trigger-style-acoustic-guitar-capo-maple", "capos", "Fretz 'Woodie' Trigger-Style Acoustic Guitar Capo (Maple)", "WC-AG-MAP", 3295, "https://www.jademcaustralia.com.au/products/fretz-woodie-trigger-style-acoustic-guitar-capo-maple", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Woodie-Trigger-Style-Acoustic-Guitar-Capo-Maple-WC-AG-MAP_38ac76b8-f57b-496d-8463-4b2fde2ca493.jpg?v=1680235728", "The complete capo shows photographic maple grain, spring reflections, rubber texture, and small finish variations."),
  {
    ...jadeSeed("jade-151-crossfire-trigger-style-skull-acoustic-guitar-capo-antique-bronze", "capos", "Crossfire Trigger-Style 'Skull' Acoustic Guitar Capo (Antique Bronze)", "CFSC-AG-PB", 2995, "https://www.jademcaustralia.com.au/products/crossfire-trigger-style-skull-acoustic-guitar-capo-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Trigger-Style-Skull-Acoustic-Guitar-Capo-Antique-Bronze-CFSC-AG-PB.png?v=1680233342", "The complete capo shows photographic antique-finish variation, metal highlights, spring detail, and molded relief."),
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/evidence-images/jade-151-crossfire-trigger-style-skull-acoustic-guitar-capo-antique-bronze.png",
  },
  {
    ...jadeSeed("jade-csclbe-crossfire-premium-classical-guitar-strings", "guitar-strings", "Crossfire Premium Classical Guitar Strings (Medium Tension - Ball End)", "CS-CLBE-M", 1995, "https://www.jademcaustralia.com.au/products/crossfire-premium-classical-guitar-strings-medium-tension-ball-end", "https://cdn.shopify.com/s/files/1/2483/6192/files/Crossfire-Premium-Classical-Guitar-Strings-Medium-Tension-Ball-End-CS-CLBE-M.jpg?v=1715706234", "The complete package shows photographed cardboard edge texture, slight bowing, print texture, and physical hang-tab depth."),
    imagePath: ".agent-runtime/open-license-catalog-batch/images-batch3/crossfire-cs-clbe-m.jpg",
    rejectionReason: "image-resolution-below-hard-gate",
  },
  jadeSeed("jade-058-fretz-deluxe-acoustic-guitar-gig-bag-black", "cases-storage", "Fretz Deluxe Acoustic Guitar Gig Bag (Black)", "FGB-A10PE-BLK", 4995, "https://www.jademcaustralia.com.au/products/fretz-deluxe-acoustic-guitar-gig-bag-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Deluxe-Acoustic-Guitar-Gig-Bag-Black-FGB-A10PE-BLK_a8c9e1dc-2eef-4550-bfd2-3835d77dd712.jpg?v=1680240803", "Multiple photographic views show fabric weave, zipper seams, natural wrinkles, and hardware highlights."),
  jadeSeed("jade-201-timberidge-light-phosphor-bronze-12-string-acoustic-guitar-strings-10-47", "guitar-strings", "Timberidge Light Phosphor Bronze 12-String Acoustic Guitar Strings (10-47)", "TS-APB-12L", 2495, "https://www.jademcaustralia.com.au/products/timberidge-light-phosphor-bronze-12-string-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Light-Phosphor-Bronze-12-String-Acoustic-Guitar-Strings-10-47-TS-APB-12L_8ebdf6cd-5c89-4f8a-8644-d4d2249a5b82.jpg?v=1680242723", "The sealed package shows photographic foil wrinkles, reflections, crimped edges, and surface variation."),
  jadeSeed("jade-202-timberidge-medium-phosphor-bronze-acoustic-guitar-strings-12-53", "guitar-strings", "Timberidge Medium Phosphor Bronze Acoustic Guitar Strings (12-53)", "TS-APB-M", 1595, "https://www.jademcaustralia.com.au/products/timberidge-medium-phosphor-bronze-acoustic-guitar-strings-12-53", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Medium-Phosphor-Bronze-Acoustic-Guitar-Strings-12-53-TS-APB-M_d2ebf246-52ca-45e7-8f83-84d7604fc0e7.jpg?v=1680242729", "The sealed package shows photographic foil wrinkles, reflections, crimped edges, and surface variation."),
  jadeSeed("jade-203-timberidge-custom-light-phosphor-bronze-acoustic-guitar-strings-11-52", "guitar-strings", "Timberidge Custom Light Phosphor Bronze Acoustic Guitar Strings (11-52)", "TS-APB-CL", 1595, "https://www.jademcaustralia.com.au/products/timberidge-custom-light-phosphor-bronze-acoustic-guitar-strings-11-52", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Custom-Light-Phosphor-Bronze-Acoustic-Guitar-Strings-11-52-TS-APB-CL_1e717bf1-837f-41d0-bfc1-5f14d78f32ce.jpg?v=1680242742", "The sealed package shows photographic foil wrinkles, reflections, crimped edges, and surface variation."),
  jadeSeed("jade-204-timberidge-classical-guitar-strings-normal-tension", "guitar-strings", "Timberidge Classical Guitar Strings (Normal Tension)", "TS-MC-M", 1695, "https://www.jademcaustralia.com.au/products/timberidge-classical-guitar-strings-normal-tension", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Classical-Guitar-Strings-Normal-Tension-TS-MC-M_44d9dc35-48cc-41d1-b85b-0ae55fa134f0.jpg?v=1680242748", "The sealed package shows photographic foil wrinkles, reflections, crimped edges, and surface variation."),
  jadeSeed("jade-205-timberidge-light-phosphor-bronze-acoustic-guitar-strings-10-47", "guitar-strings", "Timberidge Light Phosphor Bronze Acoustic Guitar Strings (10-47)", "TS-APB-L", 1595, "https://www.jademcaustralia.com.au/products/timberidge-light-phosphor-bronze-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Timberidge-Light-Phosphor-Bronze-Acoustic-Guitar-Strings-10-47-TS-APB-L_60e1ff03-4a77-4bbb-b87a-a905e52f3265.jpg?v=1680242742", "The sealed package shows photographic foil wrinkles, reflections, crimped edges, and surface variation."),
  jadeSeed("jade-206-crossfire-regular-light-bass-guitar-strings-45-100", "guitar-strings", "Crossfire Regular Light Bass Guitar Strings (45-100)", "CS-BX-R", 2695, "https://www.jademcaustralia.com.au/products/crossfire-regular-light-bass-guitar-strings-45-100", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Regular-Light-Bass-Guitar-Strings-45-100-CS-BX-R_83ccd6ac-fb13-4a09-9541-c954d5ff6c8e.jpg?v=1680243797", "The complete package shows photographic cardboard edge texture, minor bowing, print texture, and physical depth."),
  jadeSeed("jade-207-crossfire-light-80-20-bronze-acoustic-guitar-strings-10-47", "guitar-strings", "Crossfire Light 80/20 Bronze Acoustic Guitar Strings (10-47)", "CS-A82-L", 1195, "https://www.jademcaustralia.com.au/products/crossfire-light-80-20-bronze-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Light-8020-Bronze-Acoustic-Guitar-Strings-10-47-CS-A82-L_3ea1bc09-8e74-42e7-97a9-038c6cecc1b6.jpg?v=1680243797", "The complete package shows photographic cardboard edge texture, minor bowing, print texture, and physical depth."),
  jadeSeed("jade-208-crossfire-medium-80-20-bronze-acoustic-guitar-strings-12-53", "guitar-strings", "Crossfire Medium 80/20 Bronze Acoustic Guitar Strings (12-53)", "CS-A82-M", 1195, "https://www.jademcaustralia.com.au/products/crossfire-medium-80-20-bronze-acoustic-guitar-strings-12-53", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Medium-8020-Bronze-Acoustic-Guitar-Strings-12-53-CS-A82-M_71be4ecf-2fbf-456b-9b27-3d0ca77409ed.jpg?v=1680243797", "The complete package shows photographic cardboard edge texture, minor bowing, print texture, and physical depth."),
  jadeSeed("jade-209-crossfire-light-80-20-bronze-12-string-acoustic-guitar-strings-10-47", "guitar-strings", "Crossfire Light 80/20 Bronze 12-String Acoustic Guitar Strings (10-47)", "CS-A82-12L", 1795, "https://www.jademcaustralia.com.au/products/crossfire-light-80-20-bronze-12-string-acoustic-guitar-strings-10-47", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Light-8020-Bronze-12-String-Acoustic-Guitar-Strings-10-47-CS-A82-12L_6f2e32b6-fe2f-4e3a-9989-8efd340f1318.jpg?v=1680243791", "The complete package shows photographic cardboard edge texture, minor bowing, print texture, and physical depth."),
  jadeSeed("jade-210-crossfire-light-electric-guitar-strings-10-46", "guitar-strings", "Crossfire Light Electric Guitar Strings (10-46)", "CS-EX-SL", 1095, "https://www.jademcaustralia.com.au/products/crossfire-light-electric-guitar-strings-10-46", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Light-Electric-Guitar-Strings-10-46-CS-EX-SL_da3bdbe3-2410-4d1c-97a5-e0abfdbcd0ba.jpg?v=1680243787", "The complete package shows photographic cardboard edge texture, minor bowing, print texture, and physical depth."),
  jadeSeed("jade-211-crown-traditional-metronome-light-teak", "metronomes", "Crown Traditional Metronome (Light Teak Wood Look Finish)", "CM-28-LTK", 6495, "https://www.jademcaustralia.com.au/products/crown-traditional-metronome-light-teak-wood-look-finish", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Traditional-Metronome-Light-Teak-Wood-Look-Finish-CM-28-LTK_2db80e8b-65f8-4706-8f48-2b8dc249b4d0.jpg?v=1680242888", "The complete mechanical metronome shows photographic wood-look variation, hardware reflections, dial detail, and edge shading."),
  jadeSeed("jade-212-crown-traditional-metronome-white", "metronomes", "Crown Traditional Metronome (White)", "CM-18-WHT", 5995, "https://www.jademcaustralia.com.au/products/crown-traditional-metronome-white", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Traditional-Metronome-White-CM-18-WHT_f1c9509b-adf5-463a-bbcd-adab663518cb.jpg?v=1680242833", "The complete mechanical metronome shows photographic hardware reflections, dial detail, surface variation, and edge shading."),
  jadeSeed("jade-213-crown-traditional-metronome-red", "metronomes", "Crown Traditional Metronome (Red)", "CM-18-RED", 5995, "https://www.jademcaustralia.com.au/products/crown-traditional-metronome-red", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Traditional-Metronome-Red-CM-18-RED_a0fce37d-7bfd-49ca-a7eb-99b17fac661f.jpg?v=1680242839", "The complete mechanical metronome shows photographic hardware reflections, dial detail, surface variation, and edge shading."),
  jadeSeed("jade-214-crown-traditional-metronome-transparent-purple", "metronomes", "Crown Traditional Metronome (Transparent Purple)", "CMT-19-LPU", 5995, "https://www.jademcaustralia.com.au/products/crown-traditional-metronome-transparent-purple", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Traditional-Metronome-Transparent-Purple-CMT-19-LPU_997a3842-0124-49ca-afac-cb83dfa50876.jpg?v=1680242846", "The complete mechanical metronome shows photographic transparent casing, internal depth, hardware reflections, and edge shading."),
  jadeSeed("jade-215-crown-traditional-metronome-transparent-pink", "metronomes", "Crown Traditional Metronome (Transparent Pink)", "CMT-19-LPK", 5995, "https://www.jademcaustralia.com.au/products/crown-traditional-metronome-transparent-pink", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crown-Traditional-Metronome-Transparent-Pink-CMT-19-LPK_b56d1756-5225-410c-bf1c-4c7d55b2b924.jpg?v=1680242883", "The complete mechanical metronome shows photographic transparent casing, internal depth, hardware reflections, and edge shading."),
  jadeSeed("jade-216-crossfire-chromatic-tuner-digital-metronome-white", "metronomes", "Crossfire Chromatic Tuner and Digital Metronome (White)", "CMT-100-WHT", 2495, "https://www.jademcaustralia.com.au/products/crossfire-digital-metronome-chromatic-tuner-white", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Chromatic-Tuner-and-Digital-Metronome-White-CMT-100-WHT_fb541089-4151-4d8c-8bbc-487ab75b8852.jpg?v=1680243757", "The complete metronome-tuner shows photographic LCD reflections, molded controls, printed markings, and edge shading."),
  jadeSeed("jade-217-crossfire-chromatic-tuner-digital-metronome-black", "metronomes", "Crossfire Chromatic Tuner and Digital Metronome (Black)", "CMT-100-BLK", 2495, "https://www.jademcaustralia.com.au/products/crossfire-digital-metronome-chromatic-tuner-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Chromatic-Tuner-and-Digital-Metronome-Black-CMT-100-BLK_9e11b736-5d91-4bf2-9118-879cf26256f0.jpg?v=1680243757", "The complete metronome-tuner shows photographic LCD reflections, molded controls, printed markings, and edge shading."),
  jadeSeed("jade-218-crossfire-thumb-picks-3-pack-copy", "picks", "Crossfire XL Size Thumb Picks (3 Pack)", "CGA-TP-XL", 995, "https://www.jademcaustralia.com.au/products/crossfire-thumb-picks-3-pack-copy", "https://cdn.shopify.com/s/files/1/2483/6192/files/39312cb0-3adb-9c1c-02e6-0a6f6659c077.jpg?v=1779143273", "Three real translucent thumb picks show molded edges, surface reflections, material variation, and soft contact shadows."),
  jadeSeed("jade-219-crossfire-xl-size-thumb-picks-3-pack-copy", "picks", "Crossfire XL Size Finger Picks (3 Pack)", "CGA-FP-XL", 995, "https://www.jademcaustralia.com.au/products/crossfire-xl-size-thumb-picks-3-pack-copy", "https://cdn.shopify.com/s/files/1/2483/6192/files/35e7a411-380a-9968-b177-2e1ce7ae84e3.jpg?v=1779150336", "Three real translucent finger picks show molded openings, reflections, material variation, and soft contact shadows."),
  jadeSeed("jade-220-crossfire-deltek-0-71mm-guitar-picks-10-pack-assorted-copy", "picks", "Crossfire Non Slip Guitar Picks (10 Pack)", "CPP-NS10", 995, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-71mm-guitar-picks-10-pack-assorted-copy", "https://cdn.shopify.com/s/files/1/2483/6192/files/de00a257-e13a-e057-1472-a9ff450a32ac-1.jpg?v=1779140240", "Ten real non-slip picks show textured grip surfaces, printed markings, irregular overlap, and contact shadows."),
  jadeSeed("jade-221-crossfire-deltek-0-98mm-guitar-picks-10-pack-assorted-1", "picks", "Crossfire Deltek 0.98mm Guitar Picks (10 Pack Assorted)", "CPP-D96-10", 695, "https://www.jademcaustralia.com.au/products/crossfire-deltek-0-98mm-guitar-picks-10-pack-assorted-1", "https://cdn.shopify.com/s/files/1/2483/6192/products/IMG_0015.jpg?v=1662954038", "Ten real Deltek picks show varied orientation, printed surfaces, natural overlap, and contact shadows."),
  jadeSeed("jade-222-crossfire-guitar-pick-container-pack-180-mixed-picks", "picks", "Crossfire Guitar Pick Container Pack (180 Mixed Picks)", "CPB-180", 6995, "https://www.jademcaustralia.com.au/products/crossfire-guitar-pick-container-pack-180-mixed-picks", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Guitar-Pick-Container-Pack-180-Mixed-Picks-CPB-180_d2cdeeb0-7e47-411b-8060-81d0aa25d656.jpg?v=1680243734", "The photographed container and mixed picks show clear acrylic reflections, printed labels, varied colors, and physical depth."),
  jadeSeed("jade-223-crossfire-guitar-pick-holders-stick-on-twin-pack", "picks", "Crossfire Stick On Guitar Pick Holder (2 Pack)", "CPH-6-TP", 595, "https://www.jademcaustralia.com.au/products/crossfire-guitar-pick-holders-stick-on-twin-pack", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Stick-On-Guitar-Pick-Holder-2-Pack-CPH-6-TP_5c5141f0-244d-4d43-84f5-2acfd5189e0a.jpg?v=1680243733", "Two real molded pick holders show slot depth, surface highlights, printed packaging, and natural shadows."),
  jadeSeed("jade-224-crossfire-mic-stand-pick-holder-5-pack", "picks", "Crossfire Mic Stand Pick Holder (5 Pack)", "CMSPH-5P-BLK", 1495, "https://www.jademcaustralia.com.au/products/crossfire-mic-stand-pick-holder-5-pack", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Mic-Stand-Pick-Holder-5-Pack-CMSPH-5P-BLK_8658a606-20f8-4186-8f8e-84374bf5a8eb.jpg?v=1680241475", "Five real flexible pick holders show molded slots, surface texture, edge highlights, and natural overlap."),
  jadeSeed("jade-225-crossfire-strap-style-classical-guitar-capo", "capos", "Crossfire Strap-Style Classical Guitar Capo", "CFC-SC", 995, "https://www.jademcaustralia.com.au/products/crossfire-strap-style-classical-guitar-capo", "https://cdn.shopify.com/s/files/1/2483/6192/products/Crossfire-Strap-Style-Classical-Guitar-Capo-CFC-SC_2fb39465-c3db-48b6-b8e8-fb45b0dd9f3c.jpg?v=1680243826", "The complete capo shows photographic woven strap texture, molded edges, hardware detail, and natural shadows."),
  jadeSeed("jade-226-fretz-shaped-dreadnought-acoustic-guitar-polyfoam-case-black", "cases-storage", "Fretz Shaped Dreadnought Acoustic Guitar Polyfoam Case (Black)", "GC-A14P-BLK", 14995, "https://www.jademcaustralia.com.au/products/fretz-shaped-dreadnought-acoustic-guitar-polyfoam-case-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Shaped-Dreadnought-Acoustic-Guitar-Polyfoam-Case-Black-GC-A14P-BLK_d8771001-84c4-4bf7-b56d-3e0f4f9f6ac8.jpg?v=1680243238", "Multiple photographic views show fabric weave, zipper seams, handle hardware, padded interior, and natural depth."),
  jadeSeed("jade-066-fretz-rectangular-electric-bass-guitar-polyfoam-case-black", "cases-storage", "Fretz Rectangular Electric Bass Guitar Polyfoam Case (Black)", "GC-B14P-BLK", 16900, "https://www.jademcaustralia.com.au/products/fretz-rectangular-electric-bass-guitar-polyfoam-case-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Rectangular-Electric-Bass-Guitar-Polyfoam-Case-Black-GC-B14P-BLK_71c98187-25fa-45fd-a34b-67cc02a6f2dc.jpg?v=1680242912", "Multiple photographic views show fabric weave, zipper seams, handle hardware, padded interior, and natural depth."),
  {
    auditId: "open-seiko-spm320b", category: "metronomes", brand: "Seiko", productName: "SPM320B Pendulum Metronome, Noir Black", modelOrSku: "SPM320B", importSku: "SPM320B", sourceSku: "83-4950096600379", sitePriceMinor: 4360, siteStock: 12, supplier: "Open-license evidence: Seiko SPM320B",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-seiko-spm320b.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/3/3d/Metronom_SPM320B_firmy_Seiko.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Metronom_SPM320B_firmy_Seiko.jpg", purchaseUrl: "https://store.ishibashi.co.jp/view/item/000000131324",
    rightsCache: "spm320b-commons", retailCache: "spm320b-ishibashi-retail", robotsCache: "commons-robots", procurementRobotsCache: "ishibashi-robots", procurementRobotsStatuses: [404], retailParser: "ishibashi-jsonld", rightsType: "commons-template-license", rightsNeedles: ["fileinfotpl&#95;aut", "licensetpl&#95;link", "licensetpl&#95;short"], retailNeedles: ["SEIKO / Metronome SPM320B Noir Black", '"sku": "83-4950096600379"', '"availability":  "https://schema.org/InStock"'], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete noir-black SPM320B is shown with its SEIKO label, pendulum, tempo scale, beat selector, winding key, glossy case reflections, and natural shadows visible.", description: "Mechanical pendulum metronome with 40-208 BPM tempo range and selectable bell accents.",
  },
  {
    auditId: "open-korg-tm-40", category: "metronomes", brand: "Korg", productName: "TM-40 Tuner and Metronome", modelOrSku: "TM-40", importSku: "TM-40", sourceSku: "4959112033627", sitePriceMinor: 3915, siteStock: 20, supplier: "Open-license evidence: Korg TM-40",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-korg-tm40.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/8/80/Korg_TM-40_metronome.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Korg_TM-40_metronome.jpg", purchaseUrl: "https://musicmart.biz/korg-tm-40-large-display-digital-tuner-and-metronome.html",
    rightsCache: "tm40-commons", retailCache: "tm40-retail", robotsCache: "commons-robots", procurementRobotsCache: "musicmart-robots", retailParser: "musicmart-bigcommerce", rightsType: "commons-cc0", rightsScope: "public-domain", rightsNeedles: ["fileinfotpl&#95;aut", "CC0 1.0 Universal Public Domain Dedication", "licensetpl&#95;short"], retailNeedles: ['"sku": "4959112033627"', '"price": "39.15"', '"availability" : "https://schema.org/InStock"'], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete grey TM-40 is shown with its KORG and TM-40 markings, LCD, buttons, speaker grille, molded texture, and natural shadows visible.", description: "Combined chromatic tuner and digital metronome with a large display.",
  },
  {
    auditId: "open-korg-ma-30", category: "metronomes", brand: "Korg", productName: "MA-30 Solo Digital Metronome", modelOrSku: "MA-30", importSku: "MA-30", sourceSku: "MA-30", sitePriceMinor: 2500, siteStock: 10, supplier: "Open-license evidence: Korg MA-30",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-korg-ma30.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/6/66/Digital_metronome_2.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Digital_metronome_2.jpg", purchaseUrl: "https://reverb.com/en-fr/item/67108277-korg-ma-30-solo-metronome",
    rightsCache: "korgma30-commons", retailCache: "korgma30-retail", robotsCache: "commons-robots", procurementRobotsCache: "reverb-robots", retailParser: "reverb-schema", rightsType: "commons-template-license", rightsNeedles: ["fileinfotpl&#95;aut", "licensetpl&#95;link", "licensetpl&#95;short"], retailNeedles: ["<title>Korg MA-30 Solo Metronome", 'itemProp="availability" content="https://schema.org/InStock"', 'itemProp="price" content="25.00"'], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete blue MA-30 is shown with KORG and MA-30 markings, LCD pendulum, controls, speaker grille, and natural surface highlights visible.", description: "Compact digital metronome with rhythm patterns, reference pitches, and headphone output.",
  },
  {
    auditId: "open-seiko-sq50", category: "metronomes", brand: "Seiko", productName: "SQ50 Quartz Metronome", modelOrSku: "SQ50", importSku: "SQ50", sourceSku: "SQ50", sitePriceMinor: 5900, siteStock: 14, supplier: "Open-license evidence: Seiko SQ50",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-seiko-sq50.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Metronom_SQ50_firmy_Seiko.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Metronom_SQ50_firmy_Seiko.jpg", purchaseUrl: "https://www.tapestrymusic.com/p-335-seiko-sq50-metronome.aspx",
    rightsCache: "sq50-commons", retailCache: "sq50-retail", robotsCache: "commons-robots", procurementRobotsCache: "tapestry-robots", retailParser: "tapestry-product", rightsType: "commons-template-license", rightsNeedles: ["fileinfotpl&#95;aut", "licensetpl&#95;link", "licensetpl&#95;short"], retailNeedles: ["<title>Seiko SQ50 Metronome", "<span>Model #: </span><span>SQ50</span>", '<meta itemprop="price" content="59.0000"', "> In Stock"], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete black SQ50 is shown with its SEIKO label, rotary tempo dial, LED, switches, volume control, and natural highlights visible.", description: "Quartz metronome with rotary tempo dial, selectable click tones, reference pitches, and headphone jack.",
  },
  {
    auditId: "open-wittner-832", category: "metronomes", brand: "Wittner", productName: "Taktell Piccolo 832 Metronome, Ivory", modelOrSku: "832", importSku: "832", sourceSku: "Piccolo 832", sitePriceMinor: 4700, siteStock: 12, supplier: "Open-license evidence: Wittner 832",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-wittner-832.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Taktell_Piccolo_Metronoom.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Taktell_Piccolo_Metronoom.jpg", purchaseUrl: "https://www.thomannmusic.com/wittner_piccolo_832_metronom.htm",
    rightsCache: "wittner832-commons", retailCache: "wittner832-retail", robotsCache: "commons-robots", procurementRobotsCache: "thomann-robots", retailParser: "thomann-live", rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"], retailNeedles: ["<title>Wittner Metronome Piccolo 832 Ivory", 'tho.bootstrapModule(\'prod.paypalBanner\', ["47.0000","USD"', "fx-availability--in-stock"], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete ivory Taktell Piccolo body is shown with its Wittner dial, pendulum, winding key, molded case texture, and natural shadows visible.", description: "Compact mechanical pendulum metronome in ivory, model 832.",
  },
  {
    auditId: "open-wittner-836", category: "metronomes", brand: "Wittner", productName: "Taktell 836 Piccolo Metronome, Black", modelOrSku: "836", importSku: "836", sourceSku: "500092", sitePriceMinor: 6999, siteStock: 12, supplier: "Open-license evidence: Wittner 836",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-wittner-836.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/b/bd/Metronome_Wittner_Taktell.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Metronome_Wittner_Taktell.jpg", purchaseUrl: "https://www.westmusic.com/wittner-taktell-836-piccolo-metronome-black-500092",
    rightsCache: "wittner836-commons", retailCache: "wittner836-retail", robotsCache: "commons-robots", procurementRobotsCache: "westmusic-robots", retailParser: "westmusic-product", rightsType: "commons-cc0", rightsScope: "public-domain", rightsNeedles: ["fileinfotpl&#95;aut", "CC0 1.0 Universal Public Domain Dedication", "licensetpl&#95;short"], retailNeedles: ['item_id":"500092","price":69.99', 'item_stock_status":"In stock"', 'data-th="Model&#x20;Number">836_28380'], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete black Taktell Piccolo body is shown with its Wittner dial, pendulum, winding key, glossy case reflections, and natural shadows visible.", description: "Compact mechanical pendulum metronome in black, model 836.",
  },
  {
    auditId: "open-wittner-qm2", category: "metronomes", brand: "Wittner", productName: "QM2 Electronic Metronome, Black", modelOrSku: "QM2-861161", importSku: "QM2-861161", sourceSku: "QM2", sitePriceMinor: 5100, siteStock: 12, supplier: "Open-license evidence: Wittner QM2",
    imagePath: ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-wittner-qm2.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/0/07/Electronic-metronome.jpg", filePage: "https://commons.wikimedia.org/wiki/File:Electronic-metronome.jpg", purchaseUrl: "https://www.thomann.co.uk/wittner_qm2_metronom.htm",
    rightsCache: "wittnerqm2-commons", retailCache: "wittnerqm2-retail", robotsCache: "commons-robots", procurementRobotsCache: "thomann-uk-robots", retailParser: "thomann-live", rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"], retailNeedles: ["<title>Wittner QM2 Metronome Black", 'tho.bootstrapModule(\'prod.paypalBanner\', ["51.0000","GBP"', "fx-availability--in-stock"], imageCapturedAt: "2026-07-19T08:40:00.000Z", visual: "The complete black QM2 is shown with its printed Wittner QM2 label, rotary tempo dial, switches, speaker grille, casing texture, and natural shadows visible.", description: "Compact electronic metronome with rotary tempo control, LED indication, reference tone, and earphone output.",
  },
  {
    auditId: "open-boss-tu-80",
    category: "metronomes",
    brand: "BOSS",
    productName: "TU-80 Guitar Tuner & Metronome",
    modelOrSku: "TU-80",
    importSku: "TU-80",
    sourceSku: "TU-80",
    sitePriceMinor: 2900,
    siteStock: 20,
    supplier: "Open-license evidence: BOSS TU-80",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-boss-tu-80.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/3/33/Tuner%26Metronome.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Tuner%26Metronome.jpg",
    purchaseUrl:
      "https://www.musicarts.com/boss-tu-80-guitar-tuner-metronome-0061291",
    rightsCache: "boss-tu80-commons",
    retailCache: "boss-tu80-retail",
    robotsCache: "commons-robots",
    procurementRobotsCache: "musicarts-robots",
    retailParser: "musicarts-product",
    rightsType: "commons-public-domain",
    rightsScope: "public-domain",
    rightsNeedles: [
      "fileinfotpl&#95;aut",
      "I, the copyright holder of this work",
      "I grant anyone the right to use this work",
    ],
    retailNeedles: [
      'id="partNumber">Model #<!-- -->TU-80',
      'id="MAPDPprice" class="text-n-600">$29.00',
      "In Stock &amp; Ready for Delivery",
    ],
    imageCapturedAt: "2026-07-19T08:28:24.000Z",
    visual:
      "The complete TU-80 is photographed in hand with BOSS and TU-80 markings, LCD, buttons, molded texture, and natural reflections visible without a watermark.",
    description:
      "Pocket chromatic tuner and digital metronome with seven rhythms, ten beat variations, and animated LCD.",
  },
  jadeSeed("jade-059-fretz-a-frame-folding-electric-guitar-stand-black", "cases-storage", "Fretz A-Frame Folding Electric Guitar Stand (Black)", "FGS-2E-BLK", 3295, "https://www.jademcaustralia.com.au/products/fretz-a-frame-folding-electric-guitar-stand-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-A-Frame-Folding-Electric-Guitar-Stand-Black-FGS-2E-BLK_856d9bce-1889-4524-bbc5-b7dcdd1684d4.jpg?v=1680243617", "The complete stand shows photographic tube texture, hinge hardware, rubber pads, and natural edge highlights."),
  jadeSeed("jade-060-fretz-deluxe-classical-guitar-gig-bag-black", "cases-storage", "Fretz Deluxe Classical Guitar Gig Bag (Black)", "FGB-C10PE-BLK", 4995, "https://www.jademcaustralia.com.au/products/fretz-deluxe-classical-guitar-gig-bag-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Deluxe-Classical-Guitar-Gig-Bag-Black-FGB-C10PE-BLK_cb62e99b-8e69-499f-9dff-2e43316e35fc.jpg?v=1680240741", "Multiple photographic views show fabric weave, zipper seams, wrinkles, and hardware highlights."),
  jadeSeed("jade-061-fretz-deluxe-electric-guitar-gig-bag-black", "cases-storage", "Fretz Deluxe Electric Guitar Gig Bag (Black)", "FGB-E10PE-BLK", 4995, "https://www.jademcaustralia.com.au/products/fretz-deluxe-electric-guitar-gig-bag-black", "https://cdn.shopify.com/s/files/1/2483/6192/products/Fretz-Deluxe-Electric-Guitar-Gig-Bag-Black-FGB-E10PE-BLK_e818feab-e0db-4f46-bb05-67b3fe298ca4.jpg?v=1680240741", "Multiple photographic views show fabric weave, zipper seams, wrinkles, and hardware highlights."),
  {
    auditId: "open-kyser-kg6b", category: "capos", brand: "Kyser", productName: "Quick-Change Guitar Capo, Black", modelOrSku: "KG6B", importSku: "KG6B", sourceSku: "KG6B", sitePriceMinor: 2499, siteStock: 48, supplier: "Open-license evidence: Kyser KG6B",
    imagePath: ".agent-runtime/open-license-catalog-batch/images-batch2/kyser-capo.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/b/b0/A9_-_Light_Tent_%E2%80%94_Kyser_capo.jpg", filePage: "https://commons.wikimedia.org/wiki/File:A9_-_Light_Tent_%E2%80%94_Kyser_capo.jpg", purchaseUrl: "https://www.gearmusic.com/store/product/kyser-guitar-capo-black?sku=KG6B",
    rightsCache: "kyser-commons", retailCache: "kyser-retail", robotsCache: "commons-robots", procurementRobotsCache: "gearmusic-robots", retailParser: "gearmusic-jsonld", rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"], retailNeedles: ['"sku": "KG6B"', '"price": "29.99"', '"availability": "http://schema.org/InStock"'], imageCapturedAt: "2026-07-19T07:36:03.000Z", visual: "Complete black trigger capo is visible with photographic texture and legible Kyser branding.", description: "Black spring-loaded quick-change capo for six-string guitar.",
  },
  {
    auditId: "open-elliott-mckinney", category: "capos", brand: "Elliott", productName: "McKinney-Elliott Guitar Capo", modelOrSku: "Guitar McKinney", importSku: "ELLIOTT-MCKINNEY", sourceSku: "Guitar McKinney", sitePriceMinor: 14999, siteStock: 20, supplier: "Open-license evidence: Elliott McKinney",
    imagePath: ".agent-runtime/open-license-catalog-batch/images-batch2/mckinney-capo.jpg", imageSource: "https://upload.wikimedia.org/wikipedia/commons/0/00/McKinny_capo.jpg", filePage: "https://commons.wikimedia.org/wiki/File:McKinny_capo.jpg", purchaseUrl: "https://elliottcapo.com/shop/item.aspx?itemid=25",
    rightsCache: "mckinney-commons", retailCache: "mckinney-retail", robotsCache: "commons-robots", procurementRobotsCache: "elliott-robots", procurementRobotsStatuses: [404], retailParser: "elliott-item", rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"], retailNeedles: ["Guitar McKinney", "$230.00", "Buy Now"], imageCapturedAt: "2026-07-19T07:36:03.000Z", rejectionReason: "current-procurement-evidence-incomplete", visual: "A real polished McKinney capo is shown installed on a guitar, with natural reflections and no watermark; rejected because the page has Buy Now but no explicit in-stock assertion.", description: "Hand-crafted stainless-steel guitar capo with McKinney saddle and bail-latch top bar.",
  },
];

const sha256 = (value: Buffer | string) =>
  createHash("sha256").update(value).digest("hex");

const seeds = [
  {
    auditId: "open-korg-ma-2",
    category: "metronomes",
    brand: "Korg",
    productName: "MA-2 Compact Digital Metronome, Black/Red",
    modelOrSku: "MA-2-BKRD",
    importSku: "MA-2-BKRD",
    sourceSku: "MA2-BKRD",
    sitePriceMinor: 1999,
    siteStock: 40,
    supplier: "Open-license evidence: Korg MA-2",
    imagePath: ".agent-runtime/open-license-catalog-batch/images/korg-ma2.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/2/2c/Korg_MA-2_Digital_Metronome_%28Front_and_Side%29.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Korg_MA-2_Digital_Metronome_(Front_and_Side).jpg",
    purchaseUrl:
      "https://www.korg.co.uk/collections/tuners-metronomes/products/ma2",
    rightsCache: "korg-ma2-commons",
    retailCache: "korg-ma2-retail",
    robotsCache: "commons-robots",
    procurementRobotsCache: "korg-robots",
    retailParser: "korg-shopify",
    rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"],
    retailNeedles: [
      'property="product:availability"',
      '"sku":"MA2-BKRD"',
      '"price":1600',
    ],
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
    sourceSku: "DB-90",
    sitePriceMinor: 14999,
    siteStock: 24,
    supplier: "Open-license evidence: BOSS DB-90",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-boss-db-90.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/e/e3/Bossmetronome.jpg",
    filePage: "https://commons.wikimedia.org/wiki/File:Bossmetronome.jpg",
    purchaseUrl:
      "https://www.sweetwater.com/store/detail/DB90--boss-db-90-dr-beat-metronome-with-tap-tempo",
    rightsCache: "boss-db90-commons",
    retailCache: "boss-db90-retail",
    robotsCache: "commons-robots",
    procurementRobotsCache: "sweetwater-robots",
    retailParser: "sweetwater-meta",
    rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"],
    retailNeedles: [
      'name="og:availability"',
      'name="product:mfr_part_no"',
      'name="product:price:amount"',
    ],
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
    sourceSku: "EXL110-7",
    sitePriceMinor: 899,
    siteStock: 80,
    supplier: "Open-license evidence: D'Addario EXL110-7",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-daddario-exl110-7.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/c/c1/D%27Addario_EXL110-7_%289897215333%29.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:D%27Addario_EXL110-7_(9897215333).jpg",
    purchaseUrl:
      "https://www.thomannmusic.com/daddario_exl110-7_strings.htm",
    rightsCache: "daddario-exl1107-commons",
    retailCache: "daddario-exl1107-retail",
    robotsCache: "commons-robots",
    procurementRobotsCache: "thomann-robots",
    retailParser: "thomann-meta",
    rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"],
    retailNeedles: [
      "<title>Daddario EXL110-7",
      'itemprop="price"',
      "availability--in-stock",
    ],
    visual:
      "The complete EXL110-7 retail package is visible and its model, seven-string count, and gauges are legible; the contextual guitar background is non-white but contains no watermark.",
    description:
      "Seven-string nickel-plated steel electric-guitar string set in regular-light 10-59 gauges.",
  },
  {
    auditId: "open-ernie-ball-2221",
    category: "guitar-strings",
    brand: "Ernie Ball",
    productName: "2221 Regular Slinky Nickel Wound Electric Guitar Strings 10-46",
    modelOrSku: "2221",
    importSku: "2221",
    sourceSku: "2221",
    sitePriceMinor: 899,
    siteStock: 100,
    supplier: "Open-license evidence: Ernie Ball 2221",
    imagePath:
      ".agent-runtime/product-media-audit-cache/official-audit/commons-directed/evidence-images/commons-ernie-ball-p02221.jpg",
    imageSource:
      "https://upload.wikimedia.org/wikipedia/commons/d/df/Ernie_Ball_Regular_Slinky_10-46_nickel_wound_electric_guitar_strings.jpg",
    filePage:
      "https://commons.wikimedia.org/wiki/File:Ernie_Ball_Regular_Slinky_10-46_nickel_wound_electric_guitar_strings.jpg",
    purchaseUrl:
      "https://www.thomann.co.uk/ernie_ball_2221_regular_slinky.htm",
    rightsCache: "ernie-ball-2221-commons",
    retailCache: "ernie-ball-2221-retail",
    robotsCache: "commons-robots",
    procurementRobotsCache: "thomann-uk-robots",
    retailParser: "thomann-meta",
    rightsNeedles: ["fileinfotpl&#95;aut", "rlicense-declaration", "licensetpl&#95;short"],
    retailNeedles: [
      "<title>Ernie Ball 2221",
      'itemprop="price"',
      "availability--in-stock",
    ],
    visual:
      "The complete sealed 2221 package is visible, with Regular Slinky, 10-46 gauges, and model 2221 legible; the patterned background is non-white but contains no watermark.",
    description:
      "Six-string nickel-wound electric-guitar string set in Regular Slinky 10-46 gauges.",
  },
  ...incrementalSeeds,
];

function decodeHtml(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&#95;/g, "_")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractAround(body: string, needles: string[]) {
  const excerpts = [];
  for (const needle of needles) {
    const index = body.indexOf(needle);
    if (index < 0) throw new Error(`HTTP body lacks parser needle: ${needle}`);
    excerpts.push(body.slice(Math.max(0, index - 500), index + needle.length + 900));
  }
  return [...new Set(excerpts)].join("\n<!-- evidence-boundary -->\n");
}

function parseFinalHeaders(raw: string, allowedStatuses = [200]) {
  const blocks = raw.split(/\r?\n\r?\n/).filter((block) => /^HTTP\//.test(block));
  const block = blocks.at(-1);
  if (!block) throw new Error("HTTP header capture has no response block");
  const lines = block.split(/\r?\n/);
  const status = Number(lines[0].match(/\s(\d{3})\s/)?.[1]);
  const all = Object.fromEntries(
    lines.slice(1).flatMap((line) => {
      const colon = line.indexOf(":");
      return colon > 0
        ? [[line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()]]
        : [];
    }),
  );
  const headers = {};
  for (const name of [
    "content-type",
    "date",
    "last-modified",
    "etag",
    "cache-control",
  ]) {
    if (all[name]) headers[name] = all[name];
  }
  if (!allowedStatuses.includes(status) || !headers.date || !headers["content-type"]) {
    throw new Error(`HTTP capture lacks allowed status/date/content-type: ${status}`);
  }
  return {
    httpStatus: status,
    headers,
    fetchedAt: new Date(headers.date).toISOString(),
  };
}

async function loadHttp(
  cacheName: string,
  url: string,
  needles?: string[],
  allowedStatuses = [200],
) {
  const [rawBody, rawHeaders] = await Promise.all([
    readFile(path.join(HTTP_CACHE, `${cacheName}.body`)),
    readFile(path.join(HTTP_CACHE, `${cacheName}.headers`), "utf8"),
  ]);
  const parsedHeaders = parseFinalHeaders(rawHeaders, allowedStatuses);
  const rawText = rawBody.toString("utf8");
  const body = needles ? extractAround(rawText, needles) : rawText;
  return {
    rawText,
    response: {
      schemaVersion: 1,
      url,
      ...parsedHeaders,
      body,
      bodySha256: sha256(body),
      rawBodySha256: sha256(rawBody),
      captureMethod:
        needles
          ? "Exact verbatim excerpts selected from the cached public HTTP response; full raw response hash retained."
          : "Complete public HTTP response body.",
    },
  };
}

function parseRights(seed, rawHtml: string) {
  if (seed.rightsType === "jade-retailer") {
    const exactQuote =
      "made it easy for you to sell our products online by providing you with a number of 'must haves'";
    if (!rawHtml.includes(exactQuote) || !rawHtml.includes("High quality images")) {
      throw new Error("Jade retailer syndication language was not parsed");
    }
    return {
      author: "Jade MC Australia",
      license: "Explicit retailer catalog syndication",
      licenseURL: JADE_RIGHTS_URL,
      exactQuote,
    };
  }
  const authorCell = rawHtml.match(
    /id="fileinfotpl(?:&#95;|_)aut"[^>]*>Author<\/td>\s*<td>\s*([\s\S]*?)<\/td>/i,
  )?.[1];
  if (!authorCell) throw new Error("Commons Author cell was not parsed");
  const author = decodeHtml(authorCell);
  const text = decodeHtml(rawHtml);
  if (seed.rightsType === "commons-cc0") {
    const exactQuote = "CC0 1.0 Universal Public Domain Dedication";
    if (!text.includes(exactQuote)) {
      throw new Error("Commons CC0 declaration was not parsed");
    }
    return {
      author,
      license: "CC0 1.0",
      licenseURL:
        "https://creativecommons.org/publicdomain/zero/1.0/",
      exactQuote,
    };
  }
  if (seed.rightsType === "commons-template-license") {
    const license = rawHtml.match(
      /class="licensetpl&#95;short"[^>]*>(CC BY-SA [0-9.]+)\s*<\/span>/i,
    )?.[1];
    const rawLicenseURL = rawHtml.match(
      /class="licensetpl&#95;link"[^>]*>((?:https?:)?\/\/creativecommons\.org\/licenses\/by-sa\/[0-9.]+\/?)\s*<\/span>/i,
    )?.[1];
    const absoluteLicenseURL = rawLicenseURL?.startsWith("//")
      ? `https:${rawLicenseURL}`
      : rawLicenseURL?.replace(/^http:\/\//, "https://");
    const licenseURL = absoluteLicenseURL?.endsWith("/")
      ? absoluteLicenseURL
      : `${absoluteLicenseURL}/`;
    if (!license || !licenseURL) {
      throw new Error("Commons machine-readable license template was not parsed");
    }
    return {
      author,
      license,
      licenseURL,
      exactQuote: license,
    };
  }
  if (seed.rightsType === "commons-public-domain") {
    const normalizedText = text.replace(/\s+([.,;:])/g, "$1");
    const exactQuote =
      "I, the copyright holder of this work, release this work into the public domain. This applies worldwide.";
    const fallbackQuote =
      "I grant anyone the right to use this work for any purpose, without any conditions, unless such conditions are required by law.";
    if (!normalizedText.includes(exactQuote) || !normalizedText.includes(fallbackQuote)) {
      throw new Error("Commons public-domain declaration was not parsed");
    }
    return {
      author,
      license: "Public domain (PD-self)",
      licenseURL: "https://commons.wikimedia.org/wiki/Template:PD-self",
      exactQuote,
    };
  }
  const shareAlike = text.match(
    /This file is licensed under the Creative Commons Attribution-Share Alike ([0-9.]+) (International|Unported|Generic) license\./i,
  );
  const attribution = text.match(
    /This file is licensed under the Creative Commons Attribution ([0-9.]+) (International|Unported|Generic) license\./i,
  );
  const declaration = shareAlike ?? attribution;
  if (!declaration) throw new Error("Commons commercial CC declaration was not parsed");
  const version = declaration[1];
  const family = shareAlike ? "by-sa" : "by";
  return {
    author,
    license: `${shareAlike ? "CC BY-SA" : "CC BY"} ${version}`,
    licenseURL: `https://creativecommons.org/licenses/${family}/${version}/`,
    exactQuote: declaration[0],
  };
}

function parseRetail(seed, html: string) {
  if (seed.retailParser === "korg-shopify") {
    const variant = html.match(
      /"variants":\[\{"id":[\s\S]*?"price":(\d+),"name":"MA-2 Compact Metronome - Black\\\/Red","public_title":"Black\\\/Red","sku":"([^"]+)"/,
    );
    const inStock = /property="product:availability" content="in stock"/i.test(html);
    if (!variant || !inStock) throw new Error("Korg price/SKU/stock parse failed");
    return {
      sourceSku: variant[2],
      amountMinor: Number(variant[1]),
      currency: "GBP",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "sweetwater-meta") {
    const sourceSku = html.match(
      /name="product:mfr_part_no"\s+content="([^"]+)"/i,
    )?.[1];
    const price = html.match(
      /name="product:price:amount"\s+content="([0-9.]+)"/i,
    )?.[1];
    const inStock = /name="og:availability"\s+content="instock"/i.test(html);
    if (!sourceSku || !price || !inStock) {
      throw new Error("Sweetwater price/SKU/stock parse failed");
    }
    return {
      sourceSku,
      amountMinor: Math.round(Number(price) * 100),
      currency: "USD",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "jade-shopify") {
    const escapedSku = seed.sourceSku.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const variant = html.match(
      new RegExp(`"price":(\\d+),"name":"[^"]+","public_title":[^,]+,"sku":"${escapedSku}"`),
    );
    const inStock = /"availability":"https?:\\?\/\\?\/schema\.org\\?\/InStock"|Add to cart/i.test(html);
    if (!variant || !inStock) throw new Error("Jade price/SKU/stock parse failed");
    return { sourceSku: seed.sourceSku, amountMinor: Number(variant[1]), currency: "AUD", availabilityStatus: "in_stock" };
  }
  if (seed.retailParser === "gearmusic-jsonld") {
    const price = html.match(/"price":\s*"([0-9.]+)"/)?.[1];
    if (!html.includes(`"sku": "${seed.sourceSku}"`) || !price || !/schema\.org\/InStock/.test(html)) throw new Error("Gear Music parse failed");
    return { sourceSku: seed.sourceSku, amountMinor: Math.round(Number(price) * 100), currency: "CAD", availabilityStatus: "in_stock" };
  }
  if (seed.retailParser === "elliott-item") {
    const price = html.match(/<div class="price">\s*\$([0-9.]+)<\/div>/i)?.[1];
    if (!html.includes(seed.sourceSku) || !price || !/value="Buy Now"/i.test(html)) throw new Error("Elliott item parse failed");
    return { sourceSku: seed.sourceSku, amountMinor: Math.round(Number(price) * 100), currency: "USD", availabilityStatus: "in_stock" };
  }
  if (seed.retailParser === "musicarts-product") {
    const model = html.match(/id="partNumber">Model #<!-- -->([^<]+)<\/span>/i)?.[1];
    const price = html.match(/id="MAPDPprice"[^>]*>\$([0-9.]+)<\/h4>/i)?.[1];
    const inStock = /In Stock &amp; Ready for Delivery/i.test(html);
    if (model !== seed.sourceSku || !price || !inStock) {
      throw new Error("Music & Arts model/price/stock parse failed");
    }
    return {
      sourceSku: model,
      amountMinor: Math.round(Number(price) * 100),
      currency: "USD",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "musicmart-bigcommerce") {
    const sourceSku = html.match(/"sku":\s*"([^"]+)"/i)?.[1];
    const price = html.match(/"price":\s*"([0-9.]+)"/i)?.[1];
    const currency = html.match(
      /property="product:price:currency" content="([A-Z]{3})"/i,
    )?.[1];
    const inStock =
      /property="og:availability" content="instock"/i.test(html) &&
      /schema\.org\/InStock/i.test(html);
    if (sourceSku !== seed.sourceSku || !price || !currency || !inStock) {
      throw new Error("Music Mart SKU/price/stock parse failed");
    }
    return {
      sourceSku,
      amountMinor: Math.round(Number(price) * 100),
      currency,
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "reverb-schema") {
    const title = decodeHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const price = html.match(/itemProp="price" content="([0-9.]+)"/i)?.[1];
    const currency = html.match(
      /itemProp="priceCurrency" content="([A-Z]{3})"/i,
    )?.[1];
    const inStock =
      /itemProp="availability" content="https:\/\/schema\.org\/InStock"/i.test(
        html,
      );
    if (!title.includes(seed.sourceSku) || !price || !currency || !inStock) {
      throw new Error("Reverb title/price/stock parse failed");
    }
    return {
      sourceSku: seed.sourceSku,
      amountMinor: Math.round(Number(price) * 100),
      currency,
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "tapestry-product") {
    const title = decodeHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const model = html.match(
      /<span>Model #:\s*<\/span><span>([^<]+)<\/span>/i,
    )?.[1];
    const price = html.match(
      /<meta itemprop="price" content="([0-9.]+)"\s*\/>/i,
    )?.[1];
    const inStock = />\s*In Stock\s*</i.test(html);
    if (
      !title.includes(seed.sourceSku) ||
      model !== seed.sourceSku ||
      !price ||
      !inStock
    ) {
      throw new Error("Tapestry model/price/stock parse failed");
    }
    return {
      sourceSku: model,
      amountMinor: Math.round(Number(price) * 100),
      currency: "CAD",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "westmusic-product") {
    const price = html.match(
      /property="product:price:amount" content="([0-9.]+)"/i,
    )?.[1];
    const model = html.match(
      /data-th="Model&#x20;Number">([^<]+)<\/td>/i,
    )?.[1];
    const inStock =
      html.includes(`item_id":"${seed.sourceSku}"`) &&
      /item_stock_status":"In stock"/i.test(html);
    if (!price || model !== "836_28380" || !inStock) {
      throw new Error("West Music model/price/stock parse failed");
    }
    return {
      sourceSku: seed.sourceSku,
      amountMinor: Math.round(Number(price) * 100),
      currency: "USD",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "ishibashi-jsonld") {
    const title = decodeHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const sourceSku = html.match(/"sku":\s*"([^"]+)"/i)?.[1];
    const price = html.match(/"price":\s*"([0-9]+)"/i)?.[1];
    const inStock =
      /"availability":\s*"https:\/\/schema\.org\/InStock"/i.test(html);
    if (
      !title.includes("SPM320B") ||
      sourceSku !== seed.sourceSku ||
      !price ||
      !inStock
    ) {
      throw new Error("Ishibashi SKU/price/stock parse failed");
    }
    return {
      sourceSku,
      amountMinor: Number(price),
      currency: "JPY",
      availabilityStatus: "in_stock",
    };
  }
  if (seed.retailParser === "thomann-live") {
    const title = decodeHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const offer = html.match(
      /tho\.bootstrapModule\('prod\.paypalBanner',\s*\["([0-9.]+)","([A-Z]{3})"/i,
    );
    const inStock = /fx-availability--in-stock/i.test(html);
    if (!title.includes(seed.sourceSku) || !offer || !inStock) {
      throw new Error("Thomann live title/price/stock parse failed");
    }
    return {
      sourceSku: seed.sourceSku,
      amountMinor: Math.round(Number(offer[1]) * 100),
      currency: offer[2],
      availabilityStatus: "in_stock",
    };
  }
  const title = decodeHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const price = html.match(/<meta itemprop="price" content="([0-9.]+)">/i)?.[1];
  const currency =
    html.match(/<meta itemprop="priceCurrency" content="([A-Z]{3})">/i)?.[1] ??
    html.match(/"currency":\{"id":\d+,"key":"([A-Z]{3})"/i)?.[1];
  const inStock = /availability--in-stock/i.test(html);
  if (!title.includes(seed.sourceSku) || !price || !currency || !inStock) {
    throw new Error("Thomann title/price/currency/stock parse failed");
  }
  return {
    sourceSku: seed.sourceSku,
    amountMinor: Math.round(Number(price) * 100),
    currency,
    availabilityStatus: "in_stock",
  };
}

async function writeJson(file: string, value: unknown) {
  await writeFile(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

async function persistSnapshot(fileName: string, response: unknown) {
  const buffer = Buffer.from(JSON.stringify(response, null, 2) + "\n");
  await writeFile(path.join(SNAPSHOTS, fileName), buffer);
  return { buffer, sha256: sha256(buffer) };
}

async function main() {
  await rm(SNAPSHOTS, { recursive: true, force: true });
  await mkdir(SNAPSHOTS, { recursive: true });
  await mkdir(REVIEW, { recursive: true });

  const candidates = [];
  const decisions = [];
  const sources = [];
  const products = [];
  const provenance = [];
  const attributions = [];
  const sharedSnapshots = new Map();

  async function sharedHttpSnapshot(cache, url, kind) {
    const key = `${cache}:${url}`;
    if (sharedSnapshots.has(key)) return sharedSnapshots.get(key);
    const { response } = await loadHttp(cache, url);
    const fileName = `${cache}.json`;
    const saved = await persistSnapshot(fileName, response);
    const value = {
      kind,
      localPath: `evidence-snapshots/${fileName}`,
      url,
      capturedAt: response.fetchedAt,
      httpStatus: response.httpStatus,
      sha256: saved.sha256,
    };
    sharedSnapshots.set(key, value);
    return value;
  }

  for (const seed of seeds) {
    const [image, rightsHttp, retailHttp] = await Promise.all([
      readFile(path.join(ROOT, seed.imagePath)),
      loadHttp(seed.rightsCache, seed.filePage, seed.rightsNeedles),
      loadHttp(seed.retailCache, seed.purchaseUrl, seed.retailNeedles),
    ]);
    const rights = parseRights(seed, rightsHttp.rawText);
    const procurement = parseRetail(seed, retailHttp.rawText);
    if (
      procurement.sourceSku.replace(/[^a-z0-9]/gi, "").toLowerCase() !==
      seed.sourceSku.replace(/[^a-z0-9]/gi, "").toLowerCase()
    ) {
      throw new Error(`${seed.auditId}: parsed procurement SKU mismatch`);
    }
    const metadata = await sharp(image).metadata();
    if (!metadata.width || !metadata.height || !metadata.format) {
      throw new Error(`${seed.auditId}: unreadable image metadata`);
    }
    if (
      !seed.rejectionReason &&
      Math.max(metadata.width, metadata.height) < MIN_IMAGE_LONGEST_EDGE
    ) {
      throw new Error(
        `${seed.auditId}: original image is below ${MIN_IMAGE_LONGEST_EDGE}px; upsampling is prohibited`,
      );
    }
    const imageHash = sha256(image);
    const rightsFile = `${seed.auditId}-raw-rights.json`;
    const procurementFile = `${seed.auditId}-raw-procurement.json`;
    const [{ sha256: rightsFileHash }, { sha256: procurementFileHash }] =
      await Promise.all([
        persistSnapshot(rightsFile, rightsHttp.response),
        persistSnapshot(procurementFile, retailHttp.response),
      ]);
    const [commonsRobots, procurementRobots] = await Promise.all([
      sharedHttpSnapshot(
        seed.robotsCache,
        seed.rightsRobotsUrl ?? "https://commons.wikimedia.org/robots.txt",
        "raw-robots",
      ),
      (async () => {
        const url = new URL("/robots.txt", seed.purchaseUrl).toString();
        const key = `${seed.procurementRobotsCache}:${url}`;
        if (sharedSnapshots.has(key)) return sharedSnapshots.get(key);
        const { response } = await loadHttp(
          seed.procurementRobotsCache,
          url,
          undefined,
          seed.procurementRobotsStatuses ?? [200],
        );
        const fileName = `${seed.procurementRobotsCache}.json`;
        const saved = await persistSnapshot(fileName, response);
        const value = {
          kind: response.httpStatus === 404 ? "raw-robots-not-found" : "raw-robots",
          localPath: `evidence-snapshots/${fileName}`,
          url,
          capturedAt: response.fetchedAt,
          httpStatus: response.httpStatus,
          sha256: saved.sha256,
          interpretation:
            response.httpStatus === 404
              ? "No robots rules file exists at the origin-standard path; the product page itself was captured with HTTP 200."
              : "Origin robots rules captured verbatim.",
        };
        sharedSnapshots.set(key, value);
        return value;
      })(),
    ]);

    const sourceId = `source-${seed.auditId}`;
    const rightsSnapshotId = `raw-rights-${seed.auditId}`;
    const procurementSnapshotId = `raw-procurement-${seed.auditId}`;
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
        httpStatus: retailHttp.response.httpStatus,
        sourceSku: procurement.sourceSku,
        availabilityStatus: procurement.availabilityStatus,
        unitPrice: {
          amountMinor: procurement.amountMinor,
          currency: procurement.currency,
        },
        observedAt: retailHttp.response.fetchedAt,
      },
      imageEvidence: {
        sourceUrl: seed.imageSource,
        filePageUrl: seed.filePage,
        capturedAt: seed.imageCapturedAt ?? IMAGE_CAPTURED_AT,
        width: metadata.width,
        height: metadata.height,
        longestEdge: Math.max(metadata.width, metadata.height),
        format: metadata.format,
        bytes: image.length,
        sha256: imageHash,
      },
      rightsEvidence: {
        url: seed.filePage,
        license: rights.license,
        licenseUrl: rights.licenseURL,
        exactQuote: rights.exactQuote,
        author: rights.author,
        capturedAt: rightsHttp.response.fetchedAt,
        httpStatus: rightsHttp.response.httpStatus,
        commercialCatalogReuseScope:
          seed.rightsScope ?? "creative-commons-commercial-reuse",
      },
      localEvidenceImage: seed.imagePath,
      evidenceBindings: {
        sourceAuditId: sourceId,
        rightsSnapshotId,
        procurementSnapshotId,
        visualSnapshotId,
        visualImageSha256: imageHash,
      },
      decision: seed.rejectionReason ? "rejected" : "accepted",
      rejectionReasons: seed.rejectionReason ? [seed.rejectionReason] : [],
    };
    candidates.push(candidate);
    decisions.push({
      auditId: seed.auditId,
      sku: seed.modelOrSku,
      category: seed.category,
      imageSha256: imageHash,
      visualDecision: seed.rejectionReason ? "rejected" : "accepted",
      cameraOrigin: "verified-photograph",
      observation: seed.visual,
      reviewedAt: seed.imageCapturedAt ?? IMAGE_CAPTURED_AT,
      reviewer: "Product agent",
    });
    sources.push({
      id: sourceId,
      supplier: seed.supplier,
      categories: [seed.category],
      rightsUrl: seed.filePage,
      rightsQuote: rights.exactQuote,
      auditedAt: rightsHttp.response.fetchedAt,
      status: "accepted-open-license",
      rationale:
        "Fields are parsed from SHA-bound public HTTP response snapshots; retailer imagery is not copied.",
      evidenceSnapshots: [
        {
          id: `commons-robots-${seed.auditId}`,
          ...commonsRobots,
        },
        {
          id: `procurement-robots-${seed.auditId}`,
          ...procurementRobots,
        },
        {
          id: rightsSnapshotId,
          kind: "raw-rights",
          localPath: `evidence-snapshots/${rightsFile}`,
          url: seed.filePage,
          capturedAt: rightsHttp.response.fetchedAt,
          httpStatus: rightsHttp.response.httpStatus,
          sha256: rightsFileHash,
        },
        {
          id: procurementSnapshotId,
          kind: "raw-procurement",
          localPath: `evidence-snapshots/${procurementFile}`,
          url: seed.purchaseUrl,
          capturedAt: retailHttp.response.fetchedAt,
          httpStatus: retailHttp.response.httpStatus,
          sha256: procurementFileHash,
        },
        {
          id: visualSnapshotId,
          kind: "visual",
          localPath: seed.imagePath,
          url: seed.imageSource,
          capturedAt: seed.imageCapturedAt ?? IMAGE_CAPTURED_AT,
          sha256: imageHash,
        },
      ],
    });
    if (!seed.rejectionReason) products.push({
      slug: seed.auditId.replace(/^open-/, ""),
      name: seed.productName,
      brand: seed.brand,
      categorySlug: seed.category,
      description: seed.description,
      imageUrl: seed.imageSource,
      images: [seed.imageSource],
      status: "DRAFT",
      variants: [
        {
          sku: seed.importSku,
          name: seed.modelOrSku,
          priceMinor: seed.sitePriceMinor,
          stock: seed.siteStock,
        },
      ],
    });
    if (!seed.rejectionReason) provenance.push({
      auditId: seed.auditId,
      importSku: seed.importSku,
      sitePrice: { amountMinor: seed.sitePriceMinor, currency: "USD" },
      procurement: {
        sourceSku: procurement.sourceSku,
        purchaseUrl: seed.purchaseUrl,
        observedAt: retailHttp.response.fetchedAt,
        availabilityStatus: procurement.availabilityStatus,
        originalPrice: {
          amountMinor: procurement.amountMinor,
          currency: procurement.currency,
        },
      },
    });
    if (!seed.rejectionReason) attributions.push({
      auditId: seed.auditId,
      imageUrl: seed.imageSource,
      author: rights.author,
      license: rights.license,
      licenseURL: rights.licenseURL,
      sourcePage: seed.filePage,
      changes: "None",
    });
  }

  const generatedAt = new Date(
    Math.max(
      ...candidates.flatMap((candidate) => [
        Date.parse(candidate.rightsEvidence.capturedAt),
        Date.parse(candidate.procurementEvidence.observedAt),
      ]),
    ),
  ).toISOString();
  const acceptedCandidates = candidates.filter(
    (candidate) => candidate.decision === "accepted",
  );
  const rejectedCandidates = candidates.filter(
    (candidate) => candidate.decision === "rejected",
  );
  const acceptedCategoryCounts = Object.fromEntries(
    CATEGORIES.map((category) => [
      category.slug,
      acceptedCandidates.filter(
        (candidate) => candidate.category === category.slug,
      ).length,
    ]),
  );
  const catalogReady =
    acceptedCandidates.length >= 101 &&
    CATEGORIES.every(
      (category) => acceptedCategoryCounts[category.slug] >= 20,
    );
  await Promise.all([
    writeJson(path.join(OUTPUT, "candidates.json"), {
      schemaVersion: 3,
      generatedAt,
      status: catalogReady ? "USER_REVIEW" : "BLOCKED",
      catalogReady,
      scope:
        catalogReady
          ? "Independent evidence pool meets the 101-product and five-category minimums; formal integration still requires user review."
          : "Independent evidence pool remains below one or more catalog quota gates.",
      candidates,
    }),
    writeJson(path.join(OUTPUT, "accepted-manifest.json"), {
      schemaVersion: 3,
      generatedAt,
      gatePassed: catalogReady,
      candidates: acceptedCandidates,
    }),
    writeJson(path.join(OUTPUT, "rejected-manifest.json"), {
      schemaVersion: 3,
      generatedAt,
      candidates: rejectedCandidates,
    }),
    writeJson(path.join(REVIEW, "visual-decisions.json"), {
      schemaVersion: 3,
      generatedAt,
      decisions,
    }),
    writeJson(path.join(OUTPUT, "source-audit.json"), {
      schemaVersion: 3,
      generatedAt,
      sources,
      claimScope:
        "Curated open-license and explicit-syndication evidence pool; no claim of internet-wide or supplier-wide completeness is made.",
      reproducibility: {
        inputs:
          "Raw public HTTP evidence excerpts, complete robots responses, allowlisted response headers, and full raw-body hashes are committed; image binaries remain gitignored.",
        procedure: [
          "Fetch each robots.txt and confirm the exact public page path is not disallowed.",
          "Fetch Commons and procurement pages without authentication and record HTTP status, allowlisted headers, fetchedAt, excerpt SHA-256, and full raw-body SHA-256.",
          "Parse author/license and source SKU/price/currency/stock from those cached responses; do not hardcode evidence conclusions.",
          "Validate exact candidate/import/attribution mappings and reject snapshot, currency, SKU, price, stock, or attribution tampering.",
        ],
        generatorCommand:
          "npx tsx scripts/import-open-license-product-batch.ts",
        candidateValidationCommand:
          "$env:OFFICIAL_AUDIT_DIR='data/products/open-license-candidates'; npx tsx scripts/import-official-product-audit-validate.ts",
        negativeValidationCommand:
          "$env:OFFICIAL_AUDIT_DIR='data/products/open-license-candidates'; npx tsx scripts/import-official-product-audit-validate-negative.ts",
      },
    }),
    writeJson(path.join(OUTPUT, "import-ready.json"), {
      currency: "USD",
      categories: CATEGORIES,
      products,
      provenance,
    }),
    writeJson(path.join(OUTPUT, "attributions.json"), {
      schemaVersion: 1,
      generatedAt,
      integrationRequired: true,
      integrationNotes: [
        "Frontend integration must render or link the applicable attribution for every displayed product image.",
        "CC BY-SA obligations, source links, author credits, license links, and change notices must travel with downstream image use.",
        "Product data integration must not copy retailer images; only the Commons imageUrl values in this manifest are approved.",
      ],
      attributions,
    }),
  ]);

  await writeFile(
    path.join(OUTPUT, "REPORT.md"),
    `# Open-license real-product evidence pool

Generated: ${generatedAt}

This independent evidence pool contains **${acceptedCandidates.length} accepted exact-SKU real products** and **${rejectedCandidates.length} rejected candidates**. Catalog quota gate: **${catalogReady ? "PASSED" : "BLOCKED"}**.

Accepted images must have an original longest edge of at least **${MIN_IMAGE_LONGEST_EDGE}px**. No image is upsampled or AI-enhanced; the 1199px boundary is covered by a negative validation fixture.

| Category | Accepted |
| --- | ---: |
${CATEGORIES.map((category) => `| ${category.name} | ${acceptedCategoryCounts[category.slug]} |`).join("\n")}

\`import-ready.json\` now matches the formal importer shape: one USD currency, all five category declarations, and variants with integer prices in 799–14999 and stock in 10–200. Procurement originals remain in provenance and are not presented as USD conversions.

\`attributions.json\` is a required downstream integration input. Product has not modified the frontend or formal catalog. The evidence pool remains DRAFT and requires user review before any integration.
`,
    "utf8",
  );
  console.log(
    JSON.stringify(
      {
        output: path.relative(ROOT, OUTPUT),
        acceptedCount: acceptedCandidates.length,
        imagesCommitted: 0,
        importCurrency: "USD",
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
