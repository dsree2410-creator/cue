const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// pnpm monorepo wiring: watch the whole workspace so changes to
// packages/shared are picked up, and also search the workspace root's
// node_modules (for hoisted packages that live there instead of under
// this app's own node_modules).
//
// This project now runs pnpm with node-linker=hoisted (.npmrc) instead
// of pnpm's default isolated/symlinked layout, specifically because
// Metro could not reliably resolve deeply peer-dependency-keyed Expo
// packages (@expo/log-box) through pnpm's own default layout even with
// unstable_enableSymlinks. disableHierarchicalLookup + symlink
// resolution were tuned for that old isolated layout — under a hoisted
// layout they actively work against Metro's normal upward node_modules
// walk, which is what actually finds a hoisted (or non-hoisted, if pnpm
// couldn't collapse a peer-conflicted package) copy wherever pnpm put
// it. Do not re-add disableHierarchicalLookup/unstable_enableSymlinks
// without re-verifying against a real device — see docs/phase-4-report.md.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Expo Router scans src/app for route files and was including *.test.tsx
// files sitting right alongside real routes — a test file is never a
// route. Those test files import expo-router/testing-library (Jest-only,
// requires Node's `path` module), which then got pulled into the real
// app bundle Metro serves to the device and failed to resolve there,
// since `path` is a Node core module with nothing to find in node_modules
// or on the RN platform. Block both the test files themselves and the
// src/test helpers directory (only those test files import it) from ever
// being bundled at all.
//
// Built inline rather than via metro-config's own
// src/defaults/exclusionList helper: that path is an internal module
// metro-config no longer exposes through its package.json "exports" map
// on a real project install (ERR_PACKAGE_PATH_NOT_EXPORTED), even though
// it still happens to resolve in some environments. path.sep is the
// only piece this actually needs, and it's Node's own stable public API.
const sep = path.sep === "\\" ? "\\\\" : "/";
config.resolver.blockList = new RegExp(
  "(" +
    [
      `apps${sep}mobile${sep}src${sep}app${sep}.*\\.test\\.[jt]sx?`,
      `apps${sep}mobile${sep}src${sep}test${sep}.*`,
    ].join("|") +
    ")$",
);

module.exports = config;
