import { expect, test, FRONT } from './fixtures/test'

// X-6 站內連結檢查：從首頁開始，沿著 SSR 輸出的 <a href> 爬過全站（選單、麵包屑、列表卡片、分頁、文章頁），
// 每個站內連結都要直接回 200（不可被導向 /error404）。外部連結（後台、demo、mailto、tel）不檢查。
// 只用 HTTP 請求、不開瀏覽器，與瀏覽器無關，所以不標 @cross（只在 chromium project 跑一次）
const MAX_PAGES = 300

const extractLinks = (html: string, base: string): string[] =>
  [...html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/g)]
    .map((m) => m[1]!.replace(/&amp;/g, '&'))
    .filter((href) => href && !href.startsWith('#'))
    .map((href) => new URL(href, base))
    .filter((url) => url.origin === FRONT)
    .map((url) => url.pathname + url.search)

test('X-6：站內連結都能開啟，不會導向 /error404', async ({ request }) => {
  test.setTimeout(120_000)
  const queue = ['/']
  const seen = new Set(queue)
  const broken: string[] = []
  const foundOn = new Map<string, string>()

  while (queue.length > 0) {
    expect(seen.size, '站內連結數量超過上限，請確認是否產生了無限的網址').toBeLessThanOrEqual(MAX_PAGES)
    const path = queue.shift()!
    const res = await request.get(path, { maxRedirects: 0 })
    if (res.status() !== 200) {
      broken.push(`${path} → ${res.status()} ${res.headers().location ?? ''}（出現在 ${foundOn.get(path)}）`.trim())
      continue
    }
    if (!(res.headers()['content-type'] ?? '').includes('text/html')) continue
    for (const link of extractLinks(await res.text(), `${FRONT}${path}`)) {
      if (seen.has(link)) continue
      seen.add(link)
      foundOn.set(link, path)
      queue.push(link)
    }
  }

  expect(broken).toEqual([])
  // 確認真的爬到主要區塊，避免連結抓取失效時測試空轉通過
  const pages = [...seen]
  for (const prefix of ['/about', '/resume', '/portfolio/frontend', '/portfolio/design', '/portfolio/2512']) {
    expect(
      pages.some((p) => p.startsWith(prefix)),
      `應該爬到 ${prefix}`,
    ).toBe(true)
  }
  test.info().annotations.push({ type: '檢查的站內連結數', description: String(pages.length) })
})
