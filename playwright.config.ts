import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  use: {
    browserName: 'chromium',
    channel: process.env.PW_CHANNEL || undefined,
    locale: 'zh-CN',
    offline: true,
    viewport: { width: 1366, height: 850 },
    screenshot: 'only-on-failure',
  },
  timeout: 20000,
  expect: { timeout: 3500 },
  reporter: 'list',
  workers: 2,
})
