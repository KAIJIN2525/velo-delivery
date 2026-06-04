/**
 * Custom Android prebuild script for EAS.
 * Runs instead of the default "expo prebuild" command.
 *
 * Steps:
 *   1. Run expo prebuild (generates the android/ directory)
 *   2. Patch gradle-wrapper.properties to use Gradle 8.10.2
 *      (Gradle 9.0.0 bundles Kotlin 2.2.0, incompatible with expo-dev-launcher 1.9.0)
 */
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// ── Step 1: expo prebuild ─────────────────────────────────────────────────────
console.log("[prebuild] Running expo prebuild...");
execSync("npx expo prebuild --platform android", { stdio: "inherit" });

// ── Step 2: Patch Gradle wrapper ─────────────────────────────────────────────
const GRADLE_VERSION = "8.10.2";
const GRADLE_URL = `https\\://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`;
const propsPath = path.join(process.cwd(), "android", "gradle", "wrapper", "gradle-wrapper.properties");

if (!fs.existsSync(propsPath)) {
  console.warn("[prebuild] gradle-wrapper.properties not found — skipping patch.");
  process.exit(0);
}

const original = fs.readFileSync(propsPath, "utf-8");
const patched = original.replace(/^distributionUrl=.*$/m, `distributionUrl=${GRADLE_URL}`);

if (original === patched) {
  console.log(`[prebuild] Already on Gradle ${GRADLE_VERSION} — no change needed.`);
} else {
  fs.writeFileSync(propsPath, patched);
  console.log(`[prebuild] Pinned Gradle to ${GRADLE_VERSION} ✓`);
}
