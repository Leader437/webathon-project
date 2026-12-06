import { useQuery } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { CarrierDashboard, ShipperDashboard } from '@/types/api'

export function useCarrierDashboard() {
  return useQuery({
    queryKey: [...qk.dashboard, 'carrier'],
    queryFn: () => http.get<CarrierDashboard>('/dashboard/carrier'),
    refetchInterval: 30_000,
  })
}

export function useShipperDashboard() {
  return useQuery({
    queryKey: [...qk.dashboard, 'shipper'],
    queryFn: () => http.get<ShipperDashboard>('/dashboard/shipper'),
    refetchInterval: 30_000,
  })
}
