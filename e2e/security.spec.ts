import { expect, test } from './fixtures/test'

test.describe('資安標頭', () => {
  test('SEC-1：回應帶有安全標頭，且不設定 COOP（預覽依賴 window.opener） @cross', async ({ request }) => {
    const res = await request.get('/')
    const h = res.headers()
    expect(h['x-content-type-options']).toBe('nosniff')
    expect(h['x-frame-options']).toBe('DENY')
    expect(h['referrer-policy']).toBeTruthy()
    expect(h['permissions-policy']).toBeTruthy()
    expect(h['content-security-policy-report-only']).toContain("default-src 'self'")
    expect(h['cross-origin-opener-policy']).toBeUndefined()
  })

  test('SEC-2：頁面內容不含密鑰字串', async ({ request }) => {
    const html = await (await request.get('/portfolio')).text()
    expect(html).not.toMatch(/service_role|JWT_SECRET|sk_live|BEGIN (RSA )?PRIVATE KEY/)
  })

  // F-1：圖示集打包在伺服器（serverBundle: 'local'），不可向 Iconify API 外連
  for (const path of ['/about', '/portfolio/frontend']) {
    test(`F-1：${path} 的圖示由本站提供，不向 Iconify 外連 @cross`, async ({ page, guard }) => {
      const iconRequests: string[] = []
      page.on('request', (req) => {
        if (new URL(req.url()).pathname.startsWith('/api/_nuxt_icon/')) iconRequests.push(req.url())
      })
      await page.goto(path)
      // 手機版部分圖示在收合的選單裡，只檢查 SVG 已渲染出圖形
      await expect(page.locator('svg.iconify :is(path, g)').first()).toBeAttached()
      await page.waitForLoadState('networkidle')
      expect(guard.external.filter((url) => /iconify/.test(url))).toEqual([])
      for (const url of iconRequests) expect(new URL(url).hostname).toBe('127.0.0.1')
    })
  }
})
