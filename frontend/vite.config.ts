import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import vercel from './vercel.json' with { type: 'json' }

/**
 * Link previews (WhatsApp, Facebook) need absolute image URLs. Vercel gives the production domain
 * at build time, so it is never written in the code. Without it the page simply has no image.
 */
function shareImage(): Plugin {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return {
    name: 'share-image',
    transformIndexHtml: () =>
      host
        ? [
            {
              tag: 'meta',
              attrs: { property: 'og:image', content: `https://${host}/share.png` },
              injectTo: 'head',
            },
          ]
        : [],
  }
}

// `vite preview` sends the same security headers as Vercel, so a header that breaks a page shows
// up before a deploy. HSTS is left out: it must never be set for localhost.
const previewHeaders = Object.fromEntries(
  vercel.headers
    .find((h) => h.source === '/(.*)')!
    .headers.filter((h) => h.key !== 'Strict-Transport-Security')
    .map((h) => [h.key, h.value]),
)

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.DEV_API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [react(), tailwindcss(), shareImage()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      // Same-origin API in development, mirroring the Vercel /api rewrite (ADR-004).
      proxy: { '/api': { target: apiTarget, changeOrigin: true } },
    },
    preview: {
      headers: previewHeaders,
      proxy: { '/api': { target: apiTarget, changeOrigin: true } },
    },
  }
})
