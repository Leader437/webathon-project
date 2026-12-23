import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { RouteAlert, RouteDemand } from '@/types/api'

export function useRouteAlerts() {
  return useQuery({
    queryKey: qk.routeAlerts,
    queryFn: () => http.get<RouteAlert[]>('/route-alerts'),
  })
}

export interface RouteAlertInput {
  originCityId: number
  destinationCityId: number
  weightKg: number
  dateFrom: string
  dateTo: string
}

export function useSaveRouteAlert() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: RouteAlertInput) => http.post<RouteAlert>('/route-alerts', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.routeAlerts }),
  })
}

export function useDeleteRouteAlert() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => http.del(`/route-alerts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.routeAlerts }),
  })
}

/** Carrier: loads waiting per route. */
export function useRouteDemand() {
  return useQuery({
    queryKey: qk.routeDemand,
    queryFn: () => http.get<RouteDemand[]>('/route-alerts/demand'),
    refetchInterval: 120_000,
  })
}
