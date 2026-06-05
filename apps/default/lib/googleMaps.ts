/**
 * Google Maps Platform utilities — Places, Geocoding, Directions.
 * All calls go directly from the client to Google's REST APIs.
 */

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PlaceSuggestion {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

export interface PlaceDetails {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export interface RoutePoint {
  latitude: number;
  longitude: number;
}

// ─── Places Autocomplete ──────────────────────────────────────────────────────

export async function searchPlaces(input: string): Promise<PlaceSuggestion[]> {
  if (!input || input.length < 3 || !API_KEY) return [];
  try {
    const url =
      `https://maps.googleapis.com/maps/api/place/autocomplete/json` +
      `?input=${encodeURIComponent(input)}` +
      `&key=${API_KEY}` +
      `&components=country:ng` +   // bias to Nigeria
      `&language=en` +
      `&types=geocode`;
    const res = await fetch(url);
    const data = await res.json() as { status: string; predictions?: any[] };
    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") return [];
    return (data.predictions ?? []).map((p: any) => ({
      placeId: p.place_id,
      description: p.description,
      mainText: p.structured_formatting?.main_text ?? p.description,
      secondaryText: p.structured_formatting?.secondary_text ?? "",
    }));
  } catch {
    return [];
  }
}

// ─── Place Details (get lat/lng from a place_id) ──────────────────────────────

export async function getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  if (!placeId || !API_KEY) return null;
  try {
    const url =
      `https://maps.googleapis.com/maps/api/place/details/json` +
      `?place_id=${placeId}` +
      `&fields=geometry,formatted_address` +
      `&key=${API_KEY}`;
    const res = await fetch(url);
    const data = await res.json() as { status: string; result?: any };
    if (data.status !== "OK") return null;
    const loc = data.result?.geometry?.location;
    return {
      lat: loc.lat,
      lng: loc.lng,
      formattedAddress: data.result?.formatted_address ?? "",
    };
  } catch {
    return null;
  }
}

// ─── Geocoding (address string → lat/lng) ────────────────────────────────────

export async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  if (!address || !API_KEY) return null;
  try {
    const url =
      `https://maps.googleapis.com/maps/api/geocode/json` +
      `?address=${encodeURIComponent(address)}` +
      `&key=${API_KEY}` +
      `&region=ng`;
    const res = await fetch(url);
    const data = await res.json() as { status: string; results?: any[] };
    if (data.status !== "OK") return null;
    const loc = data.results?.[0]?.geometry?.location;
    return loc ? { lat: loc.lat, lng: loc.lng } : null;
  } catch {
    return null;
  }
}

// ─── Directions (get route polyline between two points) ───────────────────────

export async function getDirectionsRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<RoutePoint[]> {
  if (!API_KEY || !originLat || !originLng || !destLat || !destLng) return [];
  try {
    const url =
      `https://maps.googleapis.com/maps/api/directions/json` +
      `?origin=${originLat},${originLng}` +
      `&destination=${destLat},${destLng}` +
      `&key=${API_KEY}` +
      `&mode=driving`;
    const res = await fetch(url);
    const data = await res.json() as { status: string; routes?: any[] };
    if (data.status !== "OK") return [];
    const encoded = data.routes?.[0]?.overview_polyline?.points;
    return encoded ? decodePolyline(encoded) : [];
  } catch {
    return [];
  }
}

// ─── Decode Google's encoded polyline format ──────────────────────────────────

function decodePolyline(encoded: string): RoutePoint[] {
  const points: RoutePoint[] = [];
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
