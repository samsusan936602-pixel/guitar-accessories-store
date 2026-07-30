import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3199";

test("guest can add a product and mount Stripe Embedded Checkout", async ({
  page,
}) => {
  await page.goto(`${baseUrl}/products`);
  await page.locator('a[href^="/products/"]').first().click();

  const addResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/cart/items") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Add to Cart" }).click();
  const addResponse = await addResponsePromise;
  expect(addResponse.status()).toBe(200);

  const guestCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === "guest_cart",
  );
  expect(guestCookie).toBeDefined();
  expect(guestCookie?.httpOnly).toBe(true);
  expect(guestCookie?.sameSite).toBe("Lax");

  await page.goto(`${baseUrl}/cart`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Shopping Cart" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Proceed to Checkout" }),
  ).toBeVisible();

  const checkoutResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/checkout/session") &&
      response.request().method() === "POST",
  );
  await page.getByRole("link", { name: "Proceed to Checkout" }).click();
  const checkoutResponse = await checkoutResponsePromise;
  expect(checkoutResponse.status()).toBe(200);

  await expect(
    page.getByRole("heading", { level: 1, name: "Checkout" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Order Summary" }),
  ).toBeVisible();
  await expect(page.getByText("Calculated by Stripe")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Payment details" })
      .locator("iframe"),
  ).toBeVisible({ timeout: 30_000 });
});

test("a separate guest cannot see another guest cart", async ({
  browser,
}) => {
  const isolatedContext = await browser.newContext();
  const isolatedPage = await isolatedContext.newPage();

  await isolatedPage.goto(`${baseUrl}/checkout`);
  await expect(
    isolatedPage.getByRole("heading", {
      name: "Your cart is empty",
    }),
  ).toBeVisible();
  await expect(
    isolatedPage
      .getByRole("region", { name: "Payment details" })
      .locator("iframe"),
  ).toHaveCount(0);

  await isolatedContext.close();
});
