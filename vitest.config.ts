import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

// 測試用的假網址（import.meta.env.VITE_* 在設定載入時讀取；不會連線，fetch 一律由測試替換）
process.env.VITE_ENV_MODE = 'test'
process.env.VITE_API_BASE_URL = 'http://api.test'
process.env.VITE_ADMIN_BASE_URL = 'http://admin.test'
process.env.VITE_FRONTEND_BASE_URL = 'http://front.test'

// 兩個 project：
// - unit：不依賴 Nuxt 的純函式與 server API（node 環境，快）
// - nuxt：composable、middleware、store、元件、頁面（nuxt 環境，可以用自動匯入與 mockNuxtImport）
export default defineConfig({
  test: {
    projects: [
      {
        // Nuxt 的 ~ 別名（server/api 以 ~/server/... 匯入資料檔）
        resolve: { alias: { '~': fileURLToPath(new URL('.', import.meta.url)) } },
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['tests/nuxt/**/*.test.ts'],
          environment: 'nuxt',
          environmentOptions: {
            nuxt: {
              domEnvironment: 'happy-dom',
            },
          },
        },
      }),
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'composables/**',
        'middleware/**',
        'stores/**',
        'plugins/**',
        'server/**/*.ts',
        'components/Card/**',
        'components/Pagination/**',
        'components/Portfolio/**',
        'components/BreadCrumb/**',
        'components/AppLoading.vue',
        'pages/preview/**',
        'pages/portfolio/[[]id].vue',
        'app.vue',
      ],
      exclude: ['composables/useGsapAnimations.ts', 'composables/interface.ts'],
      // 下限依實測結果往下取整；低於下限時 CI 會失敗，要補測試而不是調低下限
      thresholds: {
        statements: 92,
        branches: 88,
        functions: 86,
        lines: 92,
      },
    },
  },
})
