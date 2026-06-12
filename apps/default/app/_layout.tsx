import { ConvexReactClient } from "convex/react";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { SystemBars } from "react-native-edge-to-edge";
import { Platform } from "react-native";
import {
    useFonts,
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    Lexend_700Bold,
    Lexend_800ExtraBold,
    Lexend_900Black,
} from "@expo-google-fonts/lexend";
import { ToastProvider } from "../lib/toast";
import { ConfirmProvider } from "../lib/confirm";
import { applyLexendDefault } from "../lib/fonts";
// Registers the background location task on native (no-op on web).
import "../lib/locationTracking";

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, {
    unsavedChangesWarning: false,
});

const secureStorage = {
    getItem: SecureStore.getItemAsync,
    setItem: SecureStore.setItemAsync,
    removeItem: SecureStore.deleteItemAsync,
};

const isNative = Platform.OS === "ios" || Platform.OS === "android";

export default function RootLayout() {
    const [fontsLoaded] = useFonts({
        Lexend_400Regular,
        Lexend_500Medium,
        Lexend_600SemiBold,
        Lexend_700Bold,
        Lexend_800ExtraBold,
        Lexend_900Black,
    });

    if (!fontsLoaded) return null; // native splash stays up until fonts are ready
    applyLexendDefault(); // patch before the tree renders so the first frame uses Lexend

    return (
        <ConvexAuthProvider client={convex} storage={isNative ? secureStorage : undefined}>
            {/* Games-style sticky immersive: nav bar hidden; an opposite-edge swipe
                peeks it temporarily, then it auto-hides again. */}
            <SystemBars hidden={{ statusBar: false, navigationBar: true }} />
            <ToastProvider>
                <ConfirmProvider>
                    <Stack screenOptions={{ headerShown: false }} />
                </ConfirmProvider>
            </ToastProvider>
        </ConvexAuthProvider>
    );
}
