import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @cue/shared ships its TypeScript source directly (main: "./src/index.ts",
  // no build step) — Next needs to know to transpile it like first-party code.
  transpilePackages: ["@cue/shared"],
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Server Actions default to a 1MB body limit; releaseCreateInputSchema
      // (packages/shared) allows APKs up to 200MB, and the add-release
      // modal's Server Action receives the file as part of its FormData
      // (Task 44) — raised to match, plus headroom for the rest of the form.
      bodySizeLimit: "205mb",
    },
  },
};

export default nextConfig;
