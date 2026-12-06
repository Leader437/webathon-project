import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import type {
  AdminAction,
  AdminOverview,
  AdminShipment,
  AdminShipmentDetail,
  AdminTrip,
  AdminTripDetail,
  AdminUser,
  AdminUserDetail,
  DuesPage,
  OverviewRange,
  Page,
  PaymentsPage,
} from './types'

type Query = Record<string, string | number | undefined>

export const adminKeys = {
  all: ['admin'] as const,
  overview: (days: number) => ['admin', 'overview', days] as const,
  list: (kind: string, q: Query) => ['admin', kind, 'list', q] as const,
  detail: (kind: string, id: string) => ['admin', kind, 'detail', id] as const,
}

/** Lists keep the previous page on screen while the next one loads. */
function useList<T>(kind: string, q: Query) {
  return useQuery({
    queryKey: adminKeys.list(kind, q),
    queryFn: ({ signal }) => http.get<Page<T>>(`/admin/${kind}`, { query: q, signal }),
    placeholderData: keepPreviousData,
  })
}

export const useAdminOverview = (days: OverviewRange) =>
  useQuery({
    queryKey: adminKeys.overview(days),
    queryFn: ({ signal }) =>
      http.get<AdminOverview>('/admin/overview', { query: { days }, signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

export const useAdminUsers = (q: Query) => useList<AdminUser>('users', q)
export const useAdminTrips = (q: Query) => useList<AdminTrip>('trips', q)
export const useAdminShipments = (q: Query) => useList<AdminShipment>('shipments', q)
export const useAdminAudit = (q: Query) => useList<AdminAction>('audit', q)

export const useAdminUser = (id: string) =>
  useQuery({
    queryKey: adminKeys.detail('users', id),
    queryFn: () => http.get<AdminUserDetail>(`/admin/users/${id}`),
  })
export const useAdminTrip = (id: string) =>
  useQuery({
    queryKey: adminKeys.detail('trips', id),
    queryFn: () => http.get<AdminTripDetail>(`/admin/trips/${id}`),
  })
export const useAdminShipment = (id: string) =>
  useQuery({
    queryKey: adminKeys.detail('shipments', id),
    queryFn: () => http.get<AdminShipmentDetail>(`/admin/shipments/${id}`),
  })

/** Every admin action invalidates the whole admin cache: counts, lists and the audit log all move together. */
function useAdminMutation<TVars, TOut>(fn: (vars: TVars) => Promise<TOut>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  })
}

export const useSetUserStatus = (id: string) =>
  useAdminMutation((v: { isActive: boolean; reason: string }) =>
    http.patch<AdminUserDetail>(`/admin/users/${id}/status`, v),
  )
export const useAdminCancelTrip = (id: string) =>
  useAdminMutation((v: { reason: string }) =>
    http.post<AdminTripDetail>(`/admin/trips/${id}/cancel`, v),
  )
export const useAdminCancelShipment = (id: string) =>
  useAdminMutation((v: { reason: string }) =>
    http.post<AdminShipmentDetail>(`/admin/shipments/${id}/cancel`, v),
  )
export const useAdminResetOtp = (id: string) =>
  useAdminMutation((v: { reason: string }) =>
    http.post<AdminShipmentDetail>(`/admin/shipments/${id}/otp/reset`, v),
  )

export const adminProofUrl = (id: string) =>
  `${import.meta.env.VITE_API_BASE_URL ?? '/api'}/admin/shipments/${id}/proof`

export const useAdminDues = (q: Query) =>
  useQuery({
    queryKey: adminKeys.list('dues', q),
    queryFn: ({ signal }) => http.get<DuesPage>('/admin/dues', { query: q, signal }),
    placeholderData: keepPreviousData,
  })

export const useAdminPayments = (q: Query) =>
  useQuery({
    queryKey: adminKeys.list('payments', q),
    queryFn: ({ signal }) => http.get<PaymentsPage>('/admin/payments', { query: q, signal }),
    placeholderData: keepPreviousData,
  })

export function useReviewPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; verdict: 'verify' | 'reject'; text?: string }) =>
      http.post(
        `/admin/payments/${v.id}/${v.verdict}`,
        v.verdict === 'verify' ? { note: v.text || undefined } : { reason: v.text },
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.all }),
  })
}
