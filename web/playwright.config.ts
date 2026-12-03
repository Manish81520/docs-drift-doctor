import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:18732', browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'make dev',
    cwd: '..',
    url: 'http://127.0.0.1:18732',
    env: { DDD_BACKEND_PORT: '18731', DDD_FRONTEND_PORT: '18732' },
    reuseExistingServer: false,
    timeout: 30000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 },
  },
})
