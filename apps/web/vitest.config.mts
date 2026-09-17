import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  resolve: {
    alias: {
      // Next's bundler swaps these for a no-op outside client code; Vitest
      // has no such bundler-level split, so do the same swap by hand —
      // otherwise importing a server-only module in a test throws (its
      // real implementation is `throw new Error(...)`).
      "server-only": new URL("./tests/noop-server-only.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
    css: true,
  },
});
