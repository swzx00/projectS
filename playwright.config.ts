import { defineConfig, devices } from '@playwright/test'

// E2E：假後端（4010）、假後台（4020）、惡意網站（4030）與建置後的 Nuxt（3100）
const APP_PORT = 3100
const baseURL = `http://127.0.0.1:${APP_PORT}`
// 沙箱只有一份 Chromium，本機與 CI 不需要設定
const executablePath = process.env.PW_CHROMIUM_PATH || undefined
const chromiumLaunch = executablePath ? { launchOptions: { executablePath, args: ['--no-sandbox'] } } : {}

const crossBrowser = { grep: /@cross/ }

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // 假後端是共用的（請求紀錄與情境），測試必須依序執行
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL,
    trace: 'off',
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...chromiumLaunch } },
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' }, ...crossBrowser },
    { name: 'msedge', use: { ...devices['Desktop Edge'], channel: 'msedge' }, ...crossBrowser },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, ...crossBrowser },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, ...crossBrowser },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] }, ...crossBrowser },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'], ...chromiumLaunch }, ...crossBrowser },
  ],
  webServer: [
    {
      command: 'node e2e/servers/index.ts',
      url: 'http://127.0.0.1:4010/__test/health',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npm run build && node .output/server/index.mjs',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        PORT: String(APP_PORT),
        HOST: '127.0.0.1',
        VITE_ENV_MODE: 'e2e',
        VITE_API_BASE_URL: 'http://127.0.0.1:4010',
        VITE_ADMIN_BASE_URL: 'http://127.0.0.1:4020',
        VITE_FRONTEND_BASE_URL: baseURL,
      },
    },
  ],
})
