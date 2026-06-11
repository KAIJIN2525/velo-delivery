import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const TASK = "velo-background-location";
const TOKEN_KEY = "velo-location-token";

/**
 * Background location task. Runs headless (even when the app is closed) while the
 * rider is online, and posts GPS to Convex using the rider's location token — a
 * plain auth session isn't available in this context.
 *
 * defineTask MUST be called at module top level so it's registered when the JS
 * loads (this module is imported for its side-effect in the root layout).
 */
TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error) return;
  const locations = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  if (!locations || locations.length === 0) return;
  const last = locations[locations.length - 1];
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    const url = process.env.EXPO_PUBLIC_CONVEX_URL;
    if (!url) return;
    const client = new ConvexHttpClient(url);
    await client.mutation(api.riders.updateLocationByToken, {
      token,
      latitude: last.coords.latitude,
      longitude: last.coords.longitude,
    });
  } catch {
    // network/permission hiccup — next location update will retry
  }
});

/** Store the rider's location token so the headless task can authenticate updates. */
export async function cacheLocationToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

/** Start background location updates (with the required Android foreground-service notification). */
export async function startBackgroundLocation(): Promise<void> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== "granted") return;
    // Background permission ("Always") — proceed even if denied; foreground updates still flow.
    await Location.requestBackgroundPermissionsAsync().catch(() => null);

    const already = await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
    if (already) return;

    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 10000,
      distanceInterval: 25,
      showsBackgroundLocationIndicator: true,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: "Velo is sharing your location",
        notificationBody: "Your live location is visible to your fleet while you're online.",
        notificationColor: "#2563EB",
      },
    });
  } catch {
    // ignore — rider can retry by toggling online
  }
}

/** Stop background location updates (called when the rider goes offline). */
export async function stopBackgroundLocation(): Promise<void> {
  try {
    const already = await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
    if (already) await Location.stopLocationUpdatesAsync(TASK);
  } catch {
    // ignore
  }
}
