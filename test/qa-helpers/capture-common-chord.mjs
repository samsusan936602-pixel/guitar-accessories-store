import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const output = path.join(root, "docs", "test-results", "common-chord");
const baseURL = "http://localhost:3199";
const browser = await chromium.launch();
const results = {
  routes: {},
  detailPath: null,
  focus: {},
};

async function inspectPage(page, label) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(250);
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.locator("img").evaluateAll(async (images) => {
    await Promise.race([
      Promise.all(images.map((image) => image.decode().catch(() => undefined))),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  });

  const inspection = await page.evaluate(() => {
    const images = [...document.images].map((image) => ({
      alt: image.alt,
      src: image.currentSrc || image.src,
      complete: image.complete,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
    }));
    return {
      title: document.title,
      viewportWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      hashLinks: [...document.querySelectorAll('a[href="#"]')].map(
        (link) => link.textContent?.trim() || "(unlabelled)",
      ),
      loadingTextVisible: [...document.querySelectorAll("body *")].some(
        (element) =>
          element.children.length === 0 &&
          /^(loading|loading\.\.\.)$/i.test(element.textContent?.trim() || "") &&
          element.getBoundingClientRect().width > 0 &&
          element.getBoundingClientRect().height > 0,
      ),
      brokenImages: images.filter(
        (image) =>
          !image.complete || image.naturalWidth === 0 || image.naturalHeight === 0,
      ),
      placeholdImages: images
        .filter((image) => image.src.includes("placehold.co"))
        .map((image) => image.src),
    };
  });
  results.routes[label] = inspection;
}

async function focusEvidence(locator) {
  await locator.scrollIntoViewIfNeeded();
  await locator.focus();
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      tag: element.tagName,
      text: element.textContent?.trim().replace(/\s+/g, " ").slice(0, 80) || "",
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
      outlineOffset: style.outlineOffset,
      boxShadow: style.boxShadow,
    };
  });
}

async function newObservedPage(context, label) {
  const page = await context.newPage();
  const network = {
    consoleErrors: [],
    requestFailures: [],
    placeholdRequests: [],
    errorResponses: [],
  };
  page.on("console", (message) => {
    if (message.type() === "error") network.consoleErrors.push(message.text());
  });
  page.on("request", (request) => {
    if (request.url().includes("placehold.co")) {
      network.placeholdRequests.push(request.url());
    }
  });
  page.on("requestfailed", (request) => {
    network.requestFailures.push({
      url: request.url(),
      error: request.failure()?.errorText || "unknown",
    });
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      network.errorResponses.push({
        status: response.status(),
        url: response.url(),
      });
    }
  });
  results.routes[`${label}Network`] = network;
  return page;
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const home = await newObservedPage(desktop, "home");
await home.goto(baseURL, { waitUntil: "domcontentloaded" });
await inspectPage(home, "home");
results.focus.header = await focusEvidence(home.locator("header a").first());
await home.screenshot({
  path: path.join(output, "desktop-home.png"),
  fullPage: true,
});

const products = await newObservedPage(desktop, "products");
await products.goto(`${baseURL}/products`, { waitUntil: "domcontentloaded" });
await inspectPage(products, "products");
results.focus.filters = await focusEvidence(
  products.locator('[aria-label="Product filters"] select').first(),
);
const detailHref = await products
  .locator('a[href^="/products/"]')
  .first()
  .getAttribute("href");
if (!detailHref) throw new Error("No live product detail link was found.");
results.detailPath = detailHref;
await products.screenshot({
  path: path.join(output, "desktop-products.png"),
  fullPage: true,
});

const detail = await newObservedPage(desktop, "detail");
await detail.goto(`${baseURL}${detailHref}`, { waitUntil: "domcontentloaded" });
await inspectPage(detail, "detail");
results.focus.variant = await focusEvidence(detail.locator("[aria-pressed]").first());
results.focus.addToCart = await focusEvidence(
  detail.getByRole("button", { name: "Add to Cart" }),
);
await detail.screenshot({
  path: path.join(output, "desktop-product-detail.png"),
  fullPage: true,
});

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mobileHome = await newObservedPage(mobile, "mobileHome");
await mobileHome.goto(baseURL, { waitUntil: "domcontentloaded" });
await inspectPage(mobileHome, "mobileHome");
await mobileHome.screenshot({
  path: path.join(output, "mobile-home.png"),
  fullPage: true,
});

await mobile.close();
await desktop.close();
await browser.close();
console.log(JSON.stringify(results, null, 2));
