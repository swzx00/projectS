import { expect, test } from './fixtures/test'

test.describe('作品文章頁', () => {
  test('可開啟已上線文章 @cross', async ({ page }) => {
    await page.goto('/portfolio/251201000101')
    await expect(page.locator('h1, h2').first()).toBeVisible()
  })

  for (const id of ['abc', '..%2Fadmin', '1234567890123456789', '0'.repeat(5) + 'x']) {
    test(`不合法 ID「${id}」導向 404，且不呼叫後端`, async ({ page, backend }) => {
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

  test('後端 500 留在原頁並顯示錯誤', async ({ page, backend, guard }) => {
    guard.allow(/.*/)
    await backend.scenario({ path: '/public/dataCard/251201000101', status: 500, body: { error: '暫時錯誤' } })
    await page.goto('/portfolio/251201000101')
    await expect(page).toHaveURL(/portfolio\/251201000101/)
    await expect(page.getByText(/錯誤/).first()).toBeVisible()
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
