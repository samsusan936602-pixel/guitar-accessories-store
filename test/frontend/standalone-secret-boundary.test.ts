import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("standalone secret boundary", () => {
  it("excludes environment files from Next output tracing", () => {
    const source = readFileSync("next.config.ts", "utf8");

    expect(source).toContain("outputFileTracingExcludes");
    expect(source).toContain('".env"');
    expect(source).toContain('".env.*"');
  });
});
