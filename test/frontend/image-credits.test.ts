import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import attributionManifest from "../../data/products/open-license-candidates/attributions.json";
import acceptedManifest from "../../data/products/open-license-candidates/accepted-manifest.json";

describe("Image credits", () => {
  const pageSource = readFileSync("src/app/image-credits/page.tsx", "utf8");
  const footerSource = readFileSync(
    "src/components/layout/Footer.tsx",
    "utf8",
  );

  it("provides a global footer link to the image credits page", () => {
    expect(footerSource).toContain('href="/image-credits"');
    expect(footerSource).toContain("Image credits");
  });

  it("renders attribution records from the approved manifest", () => {
    expect(pageSource).toContain(
      "open-license-candidates/attributions.json",
    );
    expect(pageSource).toContain("attributions.map");
    expect(attributionManifest.attributions.length).toBeGreaterThan(0);
  });

  it("can resolve a product name for every attribution", () => {
    const namedAuditIds = new Set(
      acceptedManifest.candidates.map((candidate) => candidate.auditId),
    );

    for (const attribution of attributionManifest.attributions) {
      expect(namedAuditIds.has(attribution.auditId)).toBe(true);
    }
  });

  it("keeps all required attribution fields populated", () => {
    for (const attribution of attributionManifest.attributions) {
      expect(attribution.auditId).toBeTruthy();
      expect(attribution.author).toBeTruthy();
      expect(attribution.license).toBeTruthy();
      expect(attribution.licenseURL).toMatch(/^https:\/\//);
      expect(attribution.sourcePage).toMatch(/^https:\/\//);
      expect(attribution.imageUrl).toMatch(/^https:\/\//);
      expect(attribution.changes).toBeTruthy();
    }
  });

  it("opens every external attribution link safely", () => {
    expect(pageSource).toContain('target="_blank"');
    expect(pageSource).toContain('rel="noopener noreferrer"');
    expect(pageSource).toContain("opens in a new tab");
  });

  it("includes responsive and accessible attribution structure", () => {
    expect(pageSource).toContain("<h1");
    expect(pageSource).toContain("<ol");
    expect(pageSource).toContain("<dl");
    expect(pageSource).toContain("md:grid-cols");
  });
});
