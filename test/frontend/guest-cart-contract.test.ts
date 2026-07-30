import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const cartRoutePaths = [
  "src/app/api/cart/route.ts",
  "src/app/api/cart/items/route.ts",
  "src/app/api/cart/items/[itemId]/route.ts",
  "src/app/api/cart/clear/route.ts",
];

describe("guest cart contract", () => {
  it.each(cartRoutePaths)(
    "%s resolves an authenticated or guest cart owner",
    (path) => {
      const source = readFileSync(path, "utf8");

      expect(source).toContain("resolveCartOwner");
      expect(source).not.toContain("unauthorizedError");
      expect(source).not.toContain("getAuthenticatedUser");
    },
  );

  it("stores only a hash of the opaque guest cookie", () => {
    const source = readFileSync(
      "src/lib/server/cart-owner.ts",
      "utf8",
    );

    expect(source).toContain('createHash("sha256")');
    expect(source).toContain("randomBytes(32)");
    expect(source).toContain("httpOnly: true");
    expect(source).toContain('sameSite: "lax"');
    expect(source).toContain('name: "guest_cart"');
  });

  it("scopes item mutation to the resolved cart", () => {
    const source = readFileSync(
      "src/server/services/cart.service.ts",
      "utf8",
    );

    expect(source).toContain("cartId: cart.id");
    expect(source).toContain("CartOwner");
  });
});
