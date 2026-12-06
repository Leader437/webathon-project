// Landing-page estimates, using the same formula as the pricing service (docs/API_CONTRACT.md):
// distance = haversine × 1.2; suggested rate = (km × perKm / payload) × 0.6; full truck = km × perKm
// of the smallest truck that fits. Every figure shown from here is labelled an estimate.

type Point = { name: string; lat: number; lng: number }

export const ROUTES: { id: string; from: Point; to: Point }[] = [
  {
    id: 'mux-khi',
    from: { name: 'Multan', lat: 30.1575, lng: 71.5249 },
    to: { name: 'Karachi', lat: 24.8607, lng: 67.0011 },
  },
  {
    id: 'lhe-khi',
    from: { name: 'Lahore', lat: 31.5204, lng: 74.3587 },
    to: { name: 'Karachi', lat: 24.8607, lng: 67.0011 },
  },
  {
    id: 'fsd-isb',
    from: { name: 'Faisalabad', lat: 31.4504, lng: 73.135 },
    to: { name: 'Islamabad', lat: 33.6844, lng: 73.0479 },
  },
  {
    id: 'skt-pew',
    from: { name: 'Sialkot', lat: 32.4945, lng: 74.5229 },
    to: { name: 'Peshawar', lat: 34.0151, lng: 71.5249 },
  },
]

const TRUCKS = [
  { name: 'Shehzore', payloadKg: 1500, perKm: 70 },
  { name: 'Mazda', payloadKg: 5000, perKm: 110 },
  { name: '6-wheeler', payloadKg: 10000, perKm: 160 },
  { name: '10-wheeler', payloadKg: 18000, perKm: 220 },
  { name: '22-wheeler', payloadKg: 35000, perKm: 300 },
]

/** The return truck in the examples: a 10-wheeler heading home. */
const RETURN_TRUCK = TRUCKS[3]

export function roadKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.2)
}

export function estimate(routeId: string, kg: number) {
  const route = ROUTES.find((r) => r.id === routeId) ?? ROUTES[0]
  const km = roadKm(route.from, route.to)
  const ratePerKg = Math.round(((km * RETURN_TRUCK.perKm) / RETURN_TRUCK.payloadKg) * 0.6 * 2) / 2
  const shared = Math.round(kg * ratePerKg)
  const truck = TRUCKS.find((t) => t.payloadKg >= kg) ?? TRUCKS[TRUCKS.length - 1]
  const fullTruck = Math.round(km * truck.perKm)
  return {
    route,
    km,
    ratePerKg,
    shared,
    fullTruck,
    truckName: truck.name,
    saved: Math.max(fullTruck - shared, 0),
  }
}
