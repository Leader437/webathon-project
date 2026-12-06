import { createBrowserRouter } from 'react-router-dom'
import { LandingPage } from '@/features/landing/LandingPage'
import { NotFoundPage } from '@/app/NotFoundPage'

// Route groups per docs/UI_UX_GUIDELINES.md §5. Public, shipper and carrier routes are added per feature.
export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '*', element: <NotFoundPage /> },
])
