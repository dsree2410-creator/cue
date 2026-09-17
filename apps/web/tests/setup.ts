import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// @testing-library/react's automatic cleanup only self-registers when it
// detects Vitest's *global* afterEach; this project imports test globals
// explicitly instead (no `test.globals` in vitest.config.mts), so it's
// wired up by hand here — otherwise every test file's DOM leaks into the
// next `it()` block within it.
afterEach(() => {
  cleanup();
});
