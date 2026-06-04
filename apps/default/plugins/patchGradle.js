/**
 * Patches gradle-wrapper.properties to use Gradle 8.10.2 instead of 9.0.0.
 * Called from eas.json prebuildCommand AFTER expo prebuild generates the android dir.
 *
 * Why: Gradle 9.0.0 bundles Kotlin 2.2.0, incompatible with expo-dev-launcher
 * which was compiled against Kotlin 1.9.0. Gradle 8.10.2 bundles Kotlin 1.9.24.
 *
 * No external dependencies — only Node.js built-ins.
 */
const fs = require("fs");
const path = require("path");

const GRADLE_VERSION = "8.10.2";
const GRADLE_URL = `https\\://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`;

const propsPath = path.join(process.cwd(), "android", "gradle", "wrapper", "gradle-wrapper.properties");

if (!fs.existsSync(propsPath)) {
  console.error("[patchGradle] gradle-wrapper.properties not found — skipping.");
  process.exit(0);
}

const original = fs.readFileSync(propsPath, "utf-8");
const patched = original.replace(/^distributionUrl=.*$/m, `distributionUrl=${GRADLE_URL}`);

if (original === patched) {
  console.log(`[patchGradle] Already on Gradle ${GRADLE_VERSION} — no change needed.`);
} else {
  fs.writeFileSync(propsPath, patched);
  console.log(`[patchGradle] Pinned Gradle to ${GRADLE_VERSION} ✓`);
}
