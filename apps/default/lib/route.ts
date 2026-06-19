export type LatLng = { latitude: number; longitude: number };

function distSq(a: LatLng, b: LatLng): number {
  const dx = a.latitude - b.latitude;
  const dy = a.longitude - b.longitude;
  return dx * dx + dy * dy;
}

/**
 * Trim the part of a route polyline the rider has already passed (Uber-style
 * "shrinking route"). Finds the polyline vertex nearest the current position
 * and returns from there to the end, starting exactly at the rider.
 */
export function trimRoute(points: LatLng[], current: LatLng | null | undefined): LatLng[] {
  if (!points || points.length < 2) return points ?? [];
  if (!current) return points;
  let nearest = 0;
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const d = distSq(points[i], current);
    if (d < best) {
      best = d;
      nearest = i;
    }
  }
  return [current, ...points.slice(nearest + 1)];
}
