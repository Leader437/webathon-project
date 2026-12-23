import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { GoodsCategory, Quote, SearchResult, Shipment, TrackingView } from '@/types/api'

const LIVE = 20_000

export interface SearchParams {
  originCityId: number
  destinationCityId: number
  date: string
  weightKg: number
  flexDays: number
  sort: 'price' | 'date'
}

export function useSearchTrips(params: SearchParams | null) {
  return useQuery({
    queryKey: qk.search({ ...params }),
    queryFn: () => http.get<SearchResult[]>('/search/trips', { query: { ...params } }),
    enabled: params !== null,
  })
}

export function useQuote(params: {
  tripId: string
  pickupCityId?: number
  dropCityId?: number
  weightKg?: number
}) {
  const ready = Boolean(
    params.pickupCityId && params.dropCityId && params.weightKg && params.weightKg > 0,
  )
  return useQuery({
    queryKey: qk.quote(params),
    queryFn: () => http.get<Quote>('/pricing/quote', { query: params }),
    enabled: ready,
    retry: false,
  })
}

export interface CreateShipmentInput {
  tripId: string
  pickupCityId: number
  dropCityId: number
  weightKg: number
  goodsCategory: GoodsCategory
  goodsDescription: string
  pickupAddress: string
  dropAddress: string
  receiverName: string
  receiverPhone: string
  notes?: string
}

export function useMyShipments() {
  return useQuery({
    queryKey: qk.myShipments,
    queryFn: () => http.get<Shipment[]>('/shipments/mine'),
    refetchInterval: LIVE,
  })
}

export function useShipment(id: string, enabled = true) {
  return useQuery({
    queryKey: qk.shipment(id),
    queryFn: () => http.get<Shipment>(`/shipments/${id}`),
    enabled,
    refetchInterval: LIVE,
  })
}

function useInvalidateAll() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.trips }),
      qc.invalidateQueries({ queryKey: qk.shipments }),
      qc.invalidateQueries({ queryKey: qk.dashboard }),
      qc.invalidateQueries({ queryKey: ['search'] }),
      qc.invalidateQueries({ queryKey: ['people'] }),
    ])
}

export function useCreateShipment() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (input: CreateShipmentInput) => http.post<Shipment>('/shipments', input),
    onSuccess: invalidate,
  })
}

export type ShipmentAction = 'accept' | 'reject' | 'cancel' | 'pickup' | 'in-transit'

export function useShipmentAction() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: ShipmentAction; reason?: string }) =>
      http.post<Shipment>(
        `/shipments/${id}/${action}`,
        action === 'reject' || action === 'cancel' ? { reason } : undefined,
      ),
    onSuccess: invalidate,
  })
}

/** Carrier: note that the shipper has paid the freight, or undo it. */
export function useFreightReceived() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, received }: { id: string; received: boolean }) =>
      http.post<Shipment>(`/shipments/${id}/freight-received`, { received }),
    onSuccess: invalidate,
  })
}

export function useReview() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; rating: number; comment?: string }) =>
      http.post<{ rating: number; comment: string | null }>(`/shipments/${id}/review`, body),
    onSuccess: invalidate,
  })
}

export function useDeliver() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, otp, photo }: { id: string; otp: string; photo: Blob }) => {
      const form = new FormData()
      form.append('otp', otp)
      form.append('photo', photo, 'delivery.jpg')
      return http.post<Shipment>(`/shipments/${id}/deliver`, form)
    },
    onSuccess: invalidate,
  })
}

export function useTracking(token: string) {
  return useQuery({
    queryKey: qk.tracking(token),
    queryFn: () => http.get<TrackingView>(`/tracking/${token}`),
    refetchInterval: LIVE,
    retry: false,
  })
}

export const proofUrl = (shipmentId: string) =>
  `${import.meta.env.VITE_API_BASE_URL ?? '/api'}/shipments/${shipmentId}/proof`
export const trackingProofUrl = (token: string) =>
  `${import.meta.env.VITE_API_BASE_URL ?? '/api'}/tracking/${token}/proof`

/** Shipper issues a fresh delivery code; also lifts a wrong-code lock at once. */
export function useRegenerateOtp() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (id: string) => http.post<{ otpCode: string }>(`/shipments/${id}/otp/regenerate`),
    onSuccess: invalidate,
  })
}
