import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { CheckIn, Shipment, SuggestedRate, Trip, TruckType } from '@/types/api'

export interface CreateTripInput {
  truckType: TruckType
  truckRegNo: string
  capacityKg: number
  stopCityIds: number[]
  departureDate: string
  ratePerKgPaisa: number
  driverName?: string
  driverPhone?: string
  notes?: string
}

const LIVE = 20_000

export function useMyTrips(status?: string) {
  return useQuery({
    queryKey: qk.myTrips(status),
    queryFn: () => http.get<Trip[]>('/trips/mine', { query: { status } }),
    refetchInterval: LIVE,
  })
}

export function useTrip(id: string, options: { live?: boolean; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: qk.trip(id),
    queryFn: () => http.get<Trip>(`/trips/${id}`),
    refetchInterval: options.live ? LIVE : false,
    enabled: options.enabled ?? true,
  })
}

export function useTripShipments(id: string, status?: string) {
  return useQuery({
    queryKey: qk.tripShipments(id, status),
    queryFn: () => http.get<Shipment[]>(`/trips/${id}/shipments`, { query: { status } }),
    refetchInterval: LIVE,
  })
}

export function useCheckIns(id: string, enabled = true) {
  return useQuery({
    queryKey: qk.checkIns(id),
    queryFn: () => http.get<CheckIn[]>(`/trips/${id}/check-ins`),
    enabled,
    refetchInterval: LIVE,
  })
}

export function useSuggestRate(truckType: TruckType | undefined, stopCityIds: number[]) {
  const stops = stopCityIds.join(',')
  return useQuery({
    queryKey: qk.suggestRate(truckType ?? '', stops),
    queryFn: () =>
      http.get<SuggestedRate>('/pricing/suggest-rate', {
        query: { truckType, stopCityIds: stops },
      }),
    enabled: Boolean(truckType) && stopCityIds.length >= 2,
    staleTime: 60_000,
  })
}

function useInvalidateAll() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.trips }),
      qc.invalidateQueries({ queryKey: qk.shipments }),
      qc.invalidateQueries({ queryKey: qk.dashboard }),
    ])
}

export function useCreateTrip() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (input: CreateTripInput) => http.post<Trip>('/trips', input),
    onSuccess: invalidate,
  })
}

/** null clears driver and notes; leave a field out to keep it. */
export interface UpdateTripInput {
  capacityKg?: number
  ratePerKgPaisa?: number
  departureDate?: string
  stopCityIds?: number[]
  driverName?: string | null
  driverPhone?: string | null
  notes?: string | null
}

export function useUpdateTrip(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (input: UpdateTripInput) => http.patch<Trip>(`/trips/${id}`, input),
    onSuccess: invalidate,
  })
}

export type TripAction = 'start' | 'complete' | 'cancel'

export function useTripAction(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ action, reason }: { action: TripAction; reason?: string }) =>
      http.post<Trip>(`/trips/${id}/${action}`, action === 'cancel' ? { reason } : undefined),
    onSuccess: invalidate,
  })
}

export function useCreateCheckIn(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (input: { cityId: number; note?: string }) =>
      http.post<CheckIn>(`/trips/${id}/check-ins`, input),
    onSuccess: invalidate,
  })
}

export interface DirectBookingInput {
  partyName: string
  partyPhone: string
  pickupCityId: number
  dropCityId: number
  weightKg: number
  goodsCategory: string
  goodsDescription: string
  pickupAddress: string
  dropAddress: string
  receiverName: string
  receiverPhone: string
  notes?: string
}

/** Carrier books space on their own open trip for a customer who is not on WapsiLoad. */
export function useCreateDirectBooking(tripId: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (input: DirectBookingInput) =>
      http.post<Shipment>(`/trips/${tripId}/bookings`, input),
    onSuccess: invalidate,
  })
}
