import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// index.html is read by crawlers and link previews before any JavaScript runs,
// so the store name, description and colour are filled in at build time.
// The app then takes everything else from GET /store at runtime.
const HTML_DEFAULTS = {
  VITE_STORE_NAME: 'Farm-se-Fresh',
  VITE_STORE_TAGLINE: 'Fresh organic groceries delivered',
  VITE_STORE_DESCRIPTION:
    'Farm-se-Fresh delivers fresh organic vegetables, fruits, dairy, grains and more straight from local farms to your door.',
  VITE_THEME_COLOR: '#15803d',
  VITE_API_URL: 'http://localhost:5000',
}

const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const storeHtml = (env) => ({
  name: 'store-html',
  transformIndexHtml: (html) =>
    html.replace(/__(VITE_[A-Z_]+)__/g, (m, key) => (key in HTML_DEFAULTS ? escapeHtml(env[key] || HTML_DEFAULTS[key]) : m)),
})

// https://vite.dev/config/
// Libraries change far less often than the app, so they get their own files.
// After a deploy, returning visitors re-download only the app code.
const VENDOR_CHUNKS = [
  ['react', /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser)\//],
  ['state', /node_modules\/(@reduxjs|redux|react-redux|immer|reselect|use-sync-external-store)\//],
  ['http', /node_modules\/(axios)\//],
]

export default defineConfig(({ mode }) => ({
  plugins: [react(), storeHtml(loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_'))],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          for (const [name, re] of VENDOR_CHUNKS) if (re.test(id)) return name
        },
      },
    },
  },
}))
