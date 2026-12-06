import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { NotificationInbox } from '@/types/api'

export function useNotifications() {
  return useQuery({
    queryKey: qk.notifications,
    queryFn: () => http.get<NotificationInbox>('/notifications'),
    refetchInterval: 30_000,
  })
}

export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string | 'all') =>
      http.post<NotificationInbox>(
        id === 'all' ? '/notifications/read-all' : `/notifications/${id}/read`,
      ),
    onSuccess: (inbox) => qc.setQueryData(qk.notifications, inbox),
  })
}
