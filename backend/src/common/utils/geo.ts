export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Σ haversine over consecutive points × road factor, rounded to integer km. */
export function routeDistanceKm(points: LatLng[], roadFactor: number): number {
  let km = 0;
  for (let i = 1; i < points.length; i++)
    km += haversineKm(points[i - 1], points[i]);
  return Math.round(km * roadFactor);
}
