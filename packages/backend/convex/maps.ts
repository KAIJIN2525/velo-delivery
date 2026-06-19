import { action } from "./_generated/server";
import { v } from "convex/values";

/**
 * Server-side proxy for Google Maps Platform web-service APIs.
 *
 * These APIs (Places Autocomplete, Place Details, Geocoding, Directions)
 * do NOT support CORS, so they cannot be called directly from a browser.
 * Running them inside Convex actions also keeps the API key off the client.
 *
 * Set the key once:
 *   npx convex env set GOOGLE_MAPS_API_KEY <your-key>
 */
function apiKey(): string {
  const k = process.env.GOOGLE_MAPS_API_KEY;
  if (!k) throw new Error("GOOGLE_MAPS_API_KEY is not set on the Convex deployment");
  return k;
}

// ─── Places Autocomplete ──────────────────────────────────────────────────────
export const searchPlaces = action({
  args: { input: v.string() },
  returns: v.array(
    v.object({
      placeId: v.string(),
      description: v.string(),
      mainText: v.string(),
      secondaryText: v.string(),
    })
  ),
  handler: async (_ctx, { input }) => {
    if (!input || input.trim().length < 3) return [];
    const url =
      `https://maps.googleapis.com/maps/api/place/autocomplete/json` +
      `?input=${encodeURIComponent(input)}` +
      `&key=${apiKey()}` +
      `&components=country:ng` +
      `&language=en`;
    const res = await fetch(url);
    const data = (await res.json()) as { status: string; predictions?: any[] };
    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") return [];
    return (data.predictions ?? []).map((p: any) => ({
      placeId: p.place_id as string,
      description: p.description as string,
      mainText: (p.structured_formatting?.main_text ?? p.description) as string,
      secondaryText: (p.structured_formatting?.secondary_text ?? "") as string,
    }));
  },
});

// ─── Place Details (place_id → lat/lng) ───────────────────────────────────────
export const getPlaceDetails = action({
  args: { placeId: v.string() },
  returns: v.union(
    v.object({ lat: v.number(), lng: v.number(), formattedAddress: v.string() }),
    v.null()
  ),
  handler: async (_ctx, { placeId }) => {
    if (!placeId) return null;
    const url =
      `https://maps.googleapis.com/maps/api/place/details/json` +
      `?place_id=${placeId}` +
      `&fields=geometry,formatted_address` +
      `&key=${apiKey()}`;
    const res = await fetch(url);
    const data = (await res.json()) as { status: string; result?: any };
    if (data.status !== "OK") return null;
    const loc = data.result?.geometry?.location;
    if (!loc) return null;
    return {
      lat: loc.lat as number,
      lng: loc.lng as number,
      formattedAddress: (data.result?.formatted_address ?? "") as string,
    };
  },
});

// ─── Geocoding (address string → lat/lng) ─────────────────────────────────────
export const geocode = action({
  args: { address: v.string() },
  returns: v.union(v.object({ lat: v.number(), lng: v.number() }), v.null()),
  handler: async (_ctx, { address }) => {
    if (!address) return null;
    const url =
      `https://maps.googleapis.com/maps/api/geocode/json` +
      `?address=${encodeURIComponent(address)}` +
      `&key=${apiKey()}` +
      `&region=ng`;
    const res = await fetch(url);
    const data = (await res.json()) as { status: string; results?: any[] };
    if (data.status !== "OK") return null;
    const loc = data.results?.[0]?.geometry?.location;
    return loc ? { lat: loc.lat as number, lng: loc.lng as number } : null;
  },
});

// ─── Directions (route polyline between two points) ───────────────────────────
export const getDirections = action({
  args: {
    originLat: v.number(),
    originLng: v.number(),
    destLat: v.number(),
    destLng: v.number(),
  },
  returns: v.array(v.object({ latitude: v.number(), longitude: v.number() })),
  handler: async (_ctx, { originLat, originLng, destLat, destLng }) => {
    if (!originLat || !originLng || !destLat || !destLng) return [];
    const url =
      `https://maps.googleapis.com/maps/api/directions/json` +
      `?origin=${originLat},${originLng}` +
      `&destination=${destLat},${destLng}` +
      `&key=${apiKey()}` +
      `&mode=driving`;
    const res = await fetch(url);
    const data = (await res.json()) as { status: string; routes?: any[] };
    if (data.status !== "OK") return [];
    const encoded = data.routes?.[0]?.overview_polyline?.points as string | undefined;
    return encoded ? decodePolyline(encoded) : [];
  },
});

/**
 * Like getDirections, but also returns the real road distance and Google's
 * drive-time estimate (for ETA display). Kept separate so older installed
 * builds calling getDirections keep working.
 */
export const getRoute = action({
  args: {
    originLat: v.number(),
    originLng: v.number(),
    destLat: v.number(),
    destLng: v.number(),
  },
  returns: v.union(
    v.object({
      points: v.array(v.object({ latitude: v.number(), longitude: v.number() })),
      distanceKm: v.number(),
      durationMinutes: v.number(),
    }),
    v.null()
  ),
  handler: async (_ctx, { originLat, originLng, destLat, destLng }) => {
    if (!originLat || !originLng || !destLat || !destLng) return null;
    const url =
      `https://maps.googleapis.com/maps/api/directions/json` +
      `?origin=${originLat},${originLng}` +
      `&destination=${destLat},${destLng}` +
      `&key=${apiKey()}` +
      `&mode=driving` +
      // Live traffic: with a departure time Google returns duration_in_traffic,
      // so the ETA reflects current congestion (Uber/Bolt parity).
      `&departure_time=now` +
      `&traffic_model=best_guess`;
    const res = await fetch(url);
    const data = (await res.json()) as { status: string; routes?: any[] };
    if (data.status !== "OK") return null;
    const route = data.routes?.[0];
    const encoded = route?.overview_polyline?.points as string | undefined;
    const leg = route?.legs?.[0];
    // Prefer the traffic-aware duration when present, else the free-flow one.
    const durationSecs =
      (leg?.duration_in_traffic?.value as number | undefined) ??
      (leg?.duration?.value as number | undefined) ??
      0;
    return {
      points: encoded ? decodePolyline(encoded) : [],
      distanceKm: Math.round(((leg?.distance?.value as number | undefined) ?? 0) / 100) / 10,
      durationMinutes: Math.max(1, Math.round(durationSecs / 60)),
    };
  },
});

// Decode Google's encoded polyline format into lat/lng points
function decodePolyline(encoded: string): { latitude: number; longitude: number }[] {
  const points: { latitude: number; longitude: number }[] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b: number, shift = 0, result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}
