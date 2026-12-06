import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/http'
import { qk } from '@/lib/queryKeys'

/** An expired or missing session anywhere logs the user out locally; route guards then redirect to /login. */
function handleUnauthenticated(error: unknown) {
  if (
    error instanceof ApiError &&
    error.statusCode === 401 &&
    error.code !== 'INVALID_CREDENTIALS'
  ) {
    queryClient.setQueryData(qk.me, null)
  }
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleUnauthenticated }),
  mutationCache: new MutationCache({ onError: handleUnauthenticated }),
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      refetchIntervalInBackground: false,
      // Retry network blips, never retry client errors (4xx).
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500) &&
        failureCount < 2,
    },
  },
})
