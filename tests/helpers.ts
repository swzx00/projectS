import { vi } from 'vitest'
import type { DataCard, ResponseData } from '../composables/interface'

export const API = 'http://api.test'
export const ADMIN = 'http://admin.test'

// 假文章
export const makeCard = (overrides: Partial<DataCard> = {}): DataCard => ({
  id: 251201123045,
  title: '測試文章',
  tag: ['vue', 'nuxt'],
  content: '第一行\n第二行',
  images: ['https://res.cloudinary.com/demo/image/upload/a.webp'],
  date: '2025-12-01',
  status: 1,
  ...overrides,
})

// 假列表回應（格式同後端 /public/dataCard）
export const makeList = (overrides: Partial<ResponseData> = {}): ResponseData => ({
  totalCount: 25,
  page: 1,
  perPage: 10,
  dataCard: [makeCard()],
  ...overrides,
})

// 假 fetch 回應：body 為物件時以 JSON 回傳，字串時原樣回傳（模擬代理伺服器的 HTML 錯誤頁）
export const jsonResponse = (body: unknown, status = 200, statusText = '') =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    statusText,
    headers: { 'Content-Type': typeof body === 'string' ? 'text/html' : 'application/json' },
  })

// 以 vi.fn 取代全域 fetch，回傳 mock 讓測試檢查呼叫的 URL 與參數
export const stubFetch = (impl: (url: string, init?: RequestInit) => Response | Promise<Response>) => {
  const mock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => Promise.resolve(impl(String(input), init)))
  vi.stubGlobal('fetch', mock)
  return mock
}

// 取得第 n 次 fetch 的 URL
export const calledUrl = (mock: ReturnType<typeof stubFetch>, n = 0) => String(mock.mock.calls[n]?.[0])

// 假 JWT（內容不重要，前台只把它當字串）
export const FAKE_TOKEN = 'header.payload.signature'
