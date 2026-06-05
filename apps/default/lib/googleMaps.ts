/**
 * Shared types for Google Maps data.
 *
 * The actual API calls live server-side in `convex/maps.ts` (Convex actions),
 * because Google's web-service APIs don't support browser CORS and we don't
 * want the API key shipped to the client. Call them via useAction:
 *
 *   const searchPlaces = useAction(api.maps.searchPlaces);
 *   const results = await searchPlaces({ input });
 */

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
