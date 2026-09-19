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

module.exports = config;
