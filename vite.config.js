import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In dev, /api is proxied to a backend so the browser only talks to one origin.
// Default: the local Express backend (npm run dev in backend/, port 8000).
// To use the deployed one instead, set DEV_API_TARGET=https://a-frame-backend.vercel.app in .env.development.local
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': { target: env.DEV_API_TARGET || 'http://127.0.0.1:8000', changeOrigin: true } },
    },
  }
})
