import React from "react";
import { Text, StyleSheet } from "react-native";

/**
 * Map fontWeight → the matching Lexend family. Custom fonts don't synthesize
 * weights reliably (especially on Android), so each weight needs its own family.
 */
const FAMILY: Record<string, string> = {
  "100": "Lexend_400Regular",
  "200": "Lexend_400Regular",
  "300": "Lexend_400Regular",
  "400": "Lexend_400Regular",
  normal: "Lexend_400Regular",
  "500": "Lexend_500Medium",
  "600": "Lexend_600SemiBold",
  "700": "Lexend_700Bold",
  bold: "Lexend_700Bold",
  "800": "Lexend_800ExtraBold",
  "900": "Lexend_900Black",
};

/**
 * Make Lexend the app-wide default font. Patches Text's render once so every
 * <Text> gets a Lexend family chosen from its fontWeight, without touching each
 * screen. Idempotent and fully guarded — any hiccup falls back to the original.
 */
export function applyLexendDefault(): void {
  const TextAny = Text as unknown as {
    render?: (...args: unknown[]) => React.ReactElement<{ style?: unknown }>;
    __lexendPatched?: boolean;
  };
  if (TextAny.__lexendPatched || typeof TextAny.render !== "function") return;
  const original = TextAny.render;
  TextAny.render = function patched(...args: unknown[]) {
    const element = original.apply(this, args) as React.ReactElement<{ style?: unknown }>;
    try {
      const flat = (StyleSheet.flatten(element.props.style as never) || {}) as {
        fontWeight?: string | number;
      };
      const weight = flat.fontWeight != null ? String(flat.fontWeight) : "400";
      const fontFamily = FAMILY[weight] || "Lexend_400Regular";
      // The family file already carries the weight. Neutralise fontWeight so
      // Android doesn't synthesise faux-bold on top — that mismatch between
      // measured and rendered width clips the ends of strings.
      return React.cloneElement(element, {
        style: [element.props.style, { fontFamily, fontWeight: "normal" as const }],
      });
    } catch {
      return element;
    }
  };
  TextAny.__lexendPatched = true;
}
