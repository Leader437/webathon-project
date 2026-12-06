import { useQuery } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { City } from '@/types/api'

export function useCities() {
  return useQuery({
    queryKey: qk.cities,
    queryFn: () => http.get<City[]>('/cities'),
    staleTime: Infinity,
  })
}
