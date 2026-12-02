import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import seoPlugin from './src/seo/vitePlugin.js'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), seoPlugin(loadEnv(mode, '.').VITE_SITE_URL)],
  server: {
  host: '127.0.0.1',
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:8000',
      changeOrigin: true,
    },
    '/sanctum': {
      target: 'http://127.0.0.1:8000',
      changeOrigin: true,
    },
  },
},
}))
