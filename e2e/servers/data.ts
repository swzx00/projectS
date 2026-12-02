// E2E 用的假資料（格式同後端 /public/dataCard、/admin/preview/:id）
// 這裡不 import 專案的型別：這支檔案由 node 直接執行（type stripping），只能用 type 語法

export type FakeCard = {
  id: number
  title: string
  tag: string[]
  content: string
  images: string[]
  date: string
  demo?: string
  status: number
}

export const API_ORIGIN = 'http://127.0.0.1:4010'
export const PER_PAGE = 10

const pad = (n: number) => String(n).padStart(2, '0')
const image = (n: number) => `${API_ORIGIN}/img/${n}.svg`

// 已上線文章：1～12 前端（vue、nuxt）、13～20 設計（banner、web）、21～25 edm
const published: FakeCard[] = Array.from({ length: 25 }, (_, index) => {
  const n = index + 1
  const tag = n <= 12 ? ['vue', 'nuxt'] : n <= 20 ? ['banner', 'web'] : ['edm']
  return {
    id: 251201000100 + n,
    title: `作品 ${n}`,
    tag,
    content: `第一行 ${n}\n第二行 ${n}`,
    images: [image(n), image(n + 100)],
    date: `2025-11-${pad(n)}`,
    demo: n === 1 ? 'https://example.com/demo' : undefined,
    status: 1,
  }
})

// 內容含 HTML 與 </script> 的文章（SSR 輸出跳脫檢查，SEC-7）
export const XSS_ID = 251201999999
const xss: FakeCard = {
  id: XSS_ID,
  title: '</script><script>window.__xss=1</script>',
  tag: ['vue'],
  content: '<img src=x onerror="window.__xss=1">\n</script><script>window.__xss=1</script>',
  images: [image(999)],
  date: '2025-11-30',
  status: 1,
}

// 草稿（預覽用）
export const DRAFT_ID = 251201000000
const draft: FakeCard = {
  id: DRAFT_ID,
  title: '草稿文章',
  tag: ['vue'],
  content: '草稿內容第一行\n草稿內容第二行',
  images: [image(500)],
  date: '2025-12-01',
  status: 0,
}

export const defaultCards = (): FakeCard[] => [xss, ...published, draft].map((card) => ({ ...card }))

// 後端接受的 token（其餘一律 401）
export const VALID_TOKENS = ['e2e-valid-token']
