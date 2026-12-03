import { expect, test } from './fixtures/test'

test.describe('基本導覽與 SSR', () => {
  test('首頁可開啟 @cross', async ({ page }) => {
    const response = await page.goto('/')
    expect(response?.status()).toBe(200)
    await expect(page).toHaveTitle(/林家丞/)
  })

  test('作品集列表在 SSR 輸出文章（不執行 JS 也看得到，SEO）@cross', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/portfolio')
    await expect(page.locator('h3').first()).toBeVisible()
    await expect(page.locator('a[href^="/portfolio/2512"]').first()).toBeAttached()
    await context.close()
  })

  test('不存在的路徑顯示 404 頁', async ({ page, guard }) => {
    guard.allow(/status of 404/)
    await page.goto('/no-such-page')
    await expect(page.getByText('Back to Index')).toBeVisible()
  })

  test('viewport 允許手機縮放（不含 maximum-scale、user-scalable=no）@cross', async ({ page }) => {
    await page.goto('/')
    const content = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(content).toContain('width=device-width')
    expect(content).not.toMatch(/maximum-scale|user-scalable\s*=\s*no/)
  })

  // Vercel Analytics／Speed Insights 2.x 由 Nuxt module 在 client 注入本站的 /_vercel 腳本（E2E 由 fixture 攔截，不連外）
  test('注入 Vercel Analytics 與 Speed Insights 的腳本 @cross', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('script[src*="/_vercel/insights/script.js"]')).toBeAttached()
    await expect(page.locator('script[src*="/_vercel/speed-insights/script.js"]')).toBeAttached()
  })

  // 每個測試只開一頁：同一個測試連續 goto 會在 Nuxt 初始化途中換頁，WebKit／Firefox 會中斷 JS 載入而失敗
  for (const path of ['/about', '/resume']) {
    test(`${path} 可開啟 @cross`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
    })
  }
})
