import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @cue/shared ships its TypeScript source directly (main: "./src/index.ts",
  // no build step) — Next needs to know to transpile it like first-party code.
  transpilePackages: ["@cue/shared"],
  poweredByHeader: false,
};

export default nextConfig;
