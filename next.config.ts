import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "/*": [".env", ".env.*"],
  },
  experimental: {},
};

export default nextConfig;
