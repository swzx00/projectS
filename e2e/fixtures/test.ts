import { test as base, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export const BACKEND = 'http://127.0.0.1:4010'
export const ADMIN = 'http://127.0.0.1:4020'
export const EVIL = 'http://127.0.0.1:4030'
export const FRONT = 'http://127.0.0.1:3100'
export const TOKEN = 'e2e-valid-token'

type Scenario = {
  path: string
  query?: Record<string, string>
  status?: number
  body?: unknown
  rawBody?: string
  delayMs?: number
  times?: number
}

export type Backend = {
  scenario: (s: Scenario) => Promise<void>
  log: () => Promise<{ method: string; path: string; authorization: string | null; origin: string | null }[]>
  setCards: (cards: unknown[]) => Promise<void>
}

// 允許出現的 console 訊息（預期的錯誤情境會主動標記 expectConsole）
type Fixtures = {
  backend: Backend
  guard: { allow: (pattern: RegExp) => void; external: string[] }
}

const ALLOWED_HOSTS = ['127.0.0.1', 'localhost']

const stubExternal = async (page: Page, external: string[]) => {
  // @nuxt/icon 的 API、Vercel 腳本與外部資源一律攔截，E2E 不連真實服務
  await page.route('**/api/_nuxt_icon/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"prefix":"x","icons":{},"width":24,"height":24}',
    }),
  )
  await page.route('**/_vercel/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  await page.route(/^https?:\/\/(?!(127\.0\.0\.1|localhost)[:/])/, (route) => {
    const url = new URL(route.request().url())
    if (!ALLOWED_HOSTS.includes(url.hostname)) external.push(url.href)
    const type = route.request().resourceType()
    const body = type === 'stylesheet' ? '' : type === 'script' ? '' : ''
    return route.fulfill({ status: 200, contentType: type === 'stylesheet' ? 'text/css' : 'text/plain', body })
  })
}

export const test = base.extend<Fixtures>({
  backend: [
    async ({ request }, use) => {
      await request.post(`${BACKEND}/__test/reset`)
      await use({
        scenario: async (s) => {
          await request.post(`${BACKEND}/__test/scenario`, { data: s })
        },
        log: async () => (await request.get(`${BACKEND}/__test/log`)).json(),
        setCards: async (cards) => {
          await request.post(`${BACKEND}/__test/cards`, { data: cards })
        },
      })
    },
    { auto: true },
  ],
  guard: [
    async ({ page }, use) => {
      // Safari（WebKit）對沒有 report-to 的 CSP Report-Only 會固定輸出提醒，不是 CSP 違規
      const allowed: RegExp[] = [/was delivered in report-only mode, but does not specify a 'report-to'/]
      const problems: string[] = []
      const external: string[] = []
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
      page.on('console', (msg) => {
        const text = msg.text()
        const bad = msg.type() === 'error' || /hydration|mismatch/i.test(text) || /Content Security Policy/i.test(text)
        if (bad && !allowed.some((p) => p.test(text))) problems.push(`console.${msg.type()}: ${text}`)
      })
      await stubExternal(page, external)
      await use({
        allow: (p) => {
          allowed.push(p)
        },
        external,
      })
      expect(problems, '頁面不可出現未預期的 console 錯誤、hydration mismatch 或 CSP 違規').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
