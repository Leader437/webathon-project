// TEMPORARY MOCK API — only started when VITE_ENABLE_MSW=true (see main.tsx).
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)
