export const qk = {
  me: ['me'] as const,
  cities: ['cities'] as const,
  trips: ['trips'] as const,
  myTrips: (status?: string) => ['trips', 'mine', status ?? 'all'] as const,
  trip: (id: string) => ['trips', 'detail', id] as const,
  tripShipments: (id: string, status?: string) =>
    ['trips', 'shipments', id, status ?? 'all'] as const,
  checkIns: (id: string) => ['trips', 'check-ins', id] as const,
  suggestRate: (truckType: string, stops: string) =>
    ['pricing', 'suggest', truckType, stops] as const,
  quote: (params: Record<string, unknown>) => ['pricing', 'quote', params] as const,
  search: (params: Record<string, unknown>) => ['search', params] as const,
  shipments: ['shipments'] as const,
  myShipments: ['shipments', 'mine'] as const,
  shipment: (id: string) => ['shipments', 'detail', id] as const,
  tracking: (token: string) => ['tracking', token] as const,
  dashboard: ['dashboard'] as const,
  notifications: ['notifications'] as const,
  payments: ['payments'] as const,
}
