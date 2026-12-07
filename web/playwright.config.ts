import { defineConfig } from '@playwright/test'

const existingApp = process.env.DDD_E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: existingApp ?? 'http://127.0.0.1:18732', browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: existingApp ? undefined : {
    command: 'make dev',
    cwd: '..',
    url: 'http://127.0.0.1:18732',
    env: { DDD_BACKEND_PORT: '18731', DDD_FRONTEND_PORT: '18732' },
    reuseExistingServer: false,
    timeout: 30000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 },
  },
})
