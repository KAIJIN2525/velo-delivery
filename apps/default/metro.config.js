const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

// Load environment variables from monorepo root
require("@expo/env").loadProjectEnv(monorepoRoot, { force: true });

const config = getDefaultConfig(projectRoot);

// Watch all files in the monorepo
config.watchFolders = [monorepoRoot];

// Generated export folders are created and removed by Expo during preview builds.
// Keeping them in Metro's watch set can crash the dev server with ENOENT when
// dist.snapshot/_expo is removed mid-scan.
config.resolver.blockList = /[/\\]apps[/\\]default[/\\]dist(\.snapshot)?[/\\].*/;

// Let Metro know where to resolve packages from
config.resolver.nodeModulesPaths = [
    path.resolve(projectRoot, "node_modules"),
    path.resolve(monorepoRoot, "node_modules"),
];

// Resolve `@/convex/*` and `@/shared/*` aliases at bundle time. tsconfig#paths
// is honored only by tsc, not by Metro — without this, `@/convex/_generated/api`
// imports fail at bundle time even though tsc resolves them cleanly. This
// mirrors the production setup in `apps/mobile/metro.config.js` in the Bloom
// monorepo (the canonical reference for Expo-Convex monorepo apps).
config.resolver.extraNodeModules = {
    "@/convex": path.resolve(monorepoRoot, "packages/backend/convex"),
    "@/shared": path.resolve(monorepoRoot, "packages/shared/src"),
};

module.exports = config;
