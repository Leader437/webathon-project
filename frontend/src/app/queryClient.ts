import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/http'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      // Retry network blips, never retry client errors (4xx).
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500) &&
        failureCount < 2,
    },
  },
})
