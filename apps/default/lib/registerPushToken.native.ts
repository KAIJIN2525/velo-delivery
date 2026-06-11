import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

// Show notifications while the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Requests permission and returns this device's Expo push token,
 * or null if unavailable (simulator or denied permission).
 */
// Remote push needs FCM credentials on the Android build. Until those are set up,
// calling getExpoPushTokenAsync() can hard-crash the native layer (uncatchable in JS),
// so we keep it OFF by default and flip EXPO_PUBLIC_ENABLE_PUSH=true once FCM is wired.
const PUSH_ENABLED = process.env.EXPO_PUBLIC_ENABLE_PUSH === "true";

export async function getExpoPushToken(): Promise<string | null> {
  if (!PUSH_ENABLED) return null; // FCM not configured yet — skip remote push registration
  if (!Device.isDevice) return null; // simulators can't receive push

  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== "granted") return null;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Velo",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2563EB",
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as any).easConfig?.projectId;

    const token = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return token.data;
  } catch {
    return null;
  }
}
