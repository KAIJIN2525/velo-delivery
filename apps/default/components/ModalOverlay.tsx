import React from "react";
import { KeyboardAvoidingView, Platform, type StyleProp, type ViewStyle } from "react-native";

/**
 * Drop-in replacement for a Modal's overlay <View>. RN Modals are separate
 * Android windows, so the app-level keyboard "pan" mode doesn't reach them —
 * this keeps the sheet (and its inputs) above the keyboard.
 */
export default function ModalOverlay({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <KeyboardAvoidingView style={style} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {children}
    </KeyboardAvoidingView>
  );
}
