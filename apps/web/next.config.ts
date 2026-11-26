import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @cue/shared ships its TypeScript source directly (main: "./src/index.ts",
  // no build step) — Next needs to know to transpile it like first-party code.
  transpilePackages: ["@cue/shared"],
  poweredByHeader: false,
  // Phase 4 (A4): Task 44's raised Server Action body-size limit (205mb)
  // was a mock-era workaround for routing the APK through this server as
  // FormData — real production behavior restored: the browser uploads
  // directly to R2's presigned URL (uploadApkDirectly.ts), so Server
  // Actions never see the file at all and the default 1MB limit is
  // correct again.
};

export default nextConfig;
