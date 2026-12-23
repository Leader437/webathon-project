import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { z } from 'zod'
import { queryClient } from '@/app/queryClient'
import { router } from '@/app/router'
import { ToastProvider } from '@/components/ui/Toast'
import '@/styles/index.css'

// Zod would compile validators with `new Function`, which our Content-Security-Policy forbids.
z.config({ jitless: true })

async function enableMocks() {
  // TEMPORARY: in-memory mock API for development before the backend is available.
  if (
    import.meta.env.DEV &&
    (import.meta.env.MODE === 'mock' || import.meta.env.VITE_ENABLE_MSW === 'true')
  ) {
    const { worker } = await import('./mocks/browser')
    await worker.start()
  }
}

void enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
})
