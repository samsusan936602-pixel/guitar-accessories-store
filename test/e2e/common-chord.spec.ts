import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3199";

test("homepage presents the JASNGUY QUAVENTA storefront", async ({ page }) => {
  await page.goto(`${baseUrl}/`);

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Ready when inspiration shows up.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Shop everyday gear" }),
  ).toHaveAttribute("href", "/products");
  await expect(page.locator('img[src*="placehold.co"]')).toHaveCount(0);
});

test("shop CTA leads from products to a purchasable item", async ({ page }) => {
  await page.goto(`${baseUrl}/`);

  await page.getByRole("link", { name: "Shop everyday gear" }).click();
  await expect(page).toHaveURL(`${baseUrl}/products`);
  await expect(
    page.getByRole("heading", { level: 1, name: /Everyday gear/i }),
  ).toBeVisible();
  await expect(page.locator('img[src*="placehold.co"]')).toHaveCount(0);

  await page.locator('a[href^="/products/"]').first().click();
  await expect(page.getByRole("button", { name: "Add to Cart" })).toBeVisible();
  await expect(page.getByText("Free shipping over $50")).toBeVisible();
});

test("mobile homepage menu fits without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/`);

  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  const viewport = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.innerWidth);
});
