/**
 * Custom Expo Config Plugin — pins the Android Gradle wrapper to 8.10.2.
 *
 * Why: Expo SDK 55 / React Native 0.83 generates a gradle-wrapper that pulls
 * Gradle 9.0.0, which bundles Kotlin 2.2.0. expo-dev-launcher's Gradle plugin
 * was compiled against Kotlin 1.9.0 and crashes at build time.
 * Gradle 8.10.2 bundles Kotlin 1.9.24 — fully compatible.
 *
 * This plugin runs during EAS `expo prebuild` on the build server, patching
 * gradle-wrapper.properties before Gradle starts.
 */
const { withDangerousMod } = require("@expo/config-plugins");
const path = require("path");
const fs = require("fs");

const GRADLE_VERSION = "8.10.2";
const GRADLE_URL =
  `https\\://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`;

module.exports = (config) =>
  withDangerousMod(config, [
    "android",
    async (config) => {
      const propsPath = path.join(
        config.modRequest.platformProjectRoot,
        "gradle/wrapper/gradle-wrapper.properties"
      );
      if (!fs.existsSync(propsPath)) return config;
      const original = fs.readFileSync(propsPath, "utf-8");
      const patched = original.replace(
        /^distributionUrl=.*$/m,
        `distributionUrl=${GRADLE_URL}`
      );
      fs.writeFileSync(propsPath, patched);
      console.log(`[withGradleVersion] Pinned Gradle to ${GRADLE_VERSION}`);
      return config;
    },
  ]);
