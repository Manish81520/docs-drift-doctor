import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const backendPort = Number(process.env.DDD_BACKEND_PORT ?? 8000)
const frontendPort = Number(process.env.DDD_FRONTEND_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: frontendPort,
    strictPort: true,
    proxy: { '/api': { target: `http://127.0.0.1:${backendPort}` } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
})
