import { expect, test } from './fixtures/test'

test.describe('作品文章頁', () => {
  test('可開啟已上線文章 @cross', async ({ page }) => {
    await page.goto('/portfolio/251201000101')
    await expect(page.locator('h1, h2').first()).toBeVisible()
  })

  // F-4：文章在 SSR 抓取並輸出（SEO），title 與 description 取自文章
  test('SSR 回傳的 HTML 含文章標題、內文與 <title>、description、og @cross', async ({ request }) => {
    const res = await request.get('/portfolio/251201000101')
    expect(res.status()).toBe(200)
    const html = await res.text()
    expect(html).toMatch(/<h1[^>]*>\s*作品 1\s*<\/h1>/)
    expect(html).toContain('第一行 1')
    expect(html).toContain('<title>作品 1 | 林家丞 作品集</title>')
    expect(html).toMatch(/<meta name="description" content="第一行 1 第二行 1">/)
    expect(html).toMatch(/<meta property="og:title" content="作品 1 \| 林家丞 作品集">/)
    expect(html).toMatch(/<meta property="og:description" content="第一行 1 第二行 1">/)
  })

  test('不執行 JS 也看得到文章（SSR）', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/portfolio/251201000101')
    await expect(page.locator('h1')).toHaveText('作品 1')
    await expect(page).toHaveTitle('作品 1 | 林家丞 作品集')
    await context.close()
  })

  test('hydration 沿用 SSR 的資料，client 不重複請求文章 @cross', async ({ page, backend }) => {
    await page.goto('/portfolio/251201000101')
    await expect(page.locator('h1')).toHaveText('作品 1')
    await page.waitForLoadState('networkidle')
    const log = await backend.log()
    // SSR 由 Nuxt server 請求一次（沒有 Origin）；瀏覽器端沒有再送出
    const requests = log.filter((l) => l.path === '/public/dataCard/251201000101')
    expect(requests).toHaveLength(1)
    expect(requests[0]!.origin).toBeNull()
  })

  for (const id of ['abc', '..%2Fadmin', '1234567890123456789', '0'.repeat(5) + 'x']) {
    test(`不合法 ID「${id}」導向 404，且不呼叫後端`, async ({ page, backend, guard }) => {
      // SSR 以 302 導向 /error404，瀏覽器直接載入回 404 狀態碼的頁面
      guard.allow(/status of 404/)
      await page.goto(`/portfolio/${id}`)
      await expect(page).toHaveURL(/error404/)
      const log = await backend.log()
      expect(log.filter((l) => l.path.startsWith('/public/dataCard/'))).toEqual([])
    })
  }

  test('不存在的文章（後端 404）導向 /error404', async ({ page, guard }) => {
    guard.allow(/404|資料獲取錯誤/)
    await page.goto('/portfolio/251201555555')
    await expect(page).toHaveURL(/error404/)
  })

  test('SSR 時不存在的文章與不合法 ID 回 302 導向 /error404', async ({ request }) => {
    for (const id of ['251201555555', 'abc']) {
      const res = await request.get(`/portfolio/${id}`, { maxRedirects: 0 })
      expect(res.status(), id).toBe(302)
      expect(res.headers().location, id).toBe('/error404')
    }
  })

  // SSR 後 client 不再請求，500 不會在瀏覽器產生 console 錯誤，也不可有 hydration 警告（不放寬 guard）
  test('後端 500 留在原頁並顯示錯誤', async ({ page, backend }) => {
    await backend.scenario({ path: '/public/dataCard/251201000101', status: 500, body: { error: '暫時錯誤' } })
    const res = await page.goto('/portfolio/251201000101')
    expect(res?.status()).toBe(200)
    await expect(page).toHaveURL(/portfolio\/251201000101/)
    await expect(page.getByText('暫時錯誤')).toBeVisible()
  })

  test('SEC-7：標題含 </script> 的文章不會被執行，只當文字顯示', async ({ page }) => {
    await page.goto('/portfolio/251201999999')
    await expect(page.locator('body')).toContainText('</script>')
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
    const list = await page.goto('/portfolio?page=3')
    expect(list?.status()).toBe(200)
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
  })
})
