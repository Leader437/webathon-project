import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { SupportTicket, TicketCategory } from '@/types/api'

export function useTickets() {
  return useQuery({
    queryKey: qk.tickets,
    queryFn: () => http.get<SupportTicket[]>('/support/tickets'),
    refetchInterval: 60_000,
  })
}

export function useCreateTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { category: TicketCategory; message: string; shipmentId?: string }) =>
      http.post<SupportTicket>('/support/tickets', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tickets }),
  })
}
