/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // jest-expo's preset defaults to "ios" (haste.defaultPlatform) since it
  // has to pick something platform-agnostic; Cue is Android-only (M19), so
  // every `Platform.OS === "android"` branch in real device code would
  // silently take its non-Android path under tests otherwise.
  haste: { defaultPlatform: "android", platforms: ["android", "ios", "native"] },
  moduleNameMapper: {
    "^@cue/shared$": "<rootDir>/../../packages/shared/src/index.ts",
    "^@cue/shared/(.*)$": "<rootDir>/../../packages/shared/src/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/app/**", "!src/**/*.test.{ts,tsx}"],
  // `transform` is merged with jest-expo's preset (unlike the array-typed
  // transformIgnorePatterns below, which replaces it outright) — the preset
  // only wires babel-jest to `.js/.jsx/.ts/.tsx`, so lucide-react-native's
  // ESM-only `.mjs` files need their own entry or Jest tries to `require()`
  // them as CommonJS and chokes on `export`.
  transform: {
    "\\.mjs$": "babel-jest",
  },
  // jest-expo's own resolved pattern (not the one in its source — jest-expo
  // widens it further at require-time to also cover pnpm's `.pnpm` layout)
  // doesn't include lucide-react-native, which ships ESM-only `.mjs` files
  // that Jest can't run un-transformed. Extend the real pattern rather than
  // guessing a replacement — setting this key at all replaces the preset's
  // value outright, so the base must be read back out and appended to.
  transformIgnorePatterns: [require("jest-expo/jest-preset").transformIgnorePatterns[0].replace(")", "|lucide-react-native)")],
};
