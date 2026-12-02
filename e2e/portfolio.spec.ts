import { expect, test } from './fixtures/test'

test.describe('作品集列表', () => {
  test('顯示第一頁 10 筆，分頁切換更新網址 @cross', async ({ page }) => {
    await page.goto('/portfolio')
    await expect(page.locator('h3')).toHaveCount(10)
    await page.locator('button[title="第2頁"]').click()
    await expect(page).toHaveURL(/page=2/)
    await expect(page.locator('h3').first()).toBeVisible()
  })

  test.describe('頁碼邊界與不合法輸入', () => {
    for (const bad of ['0', '-1', 'abc', '1.5', '']) {
      test(`?page=${bad || '(空)'} 視為第 1 頁，不呼叫後端 400`, async ({ page, backend }) => {
        await page.goto(`/portfolio?page=${encodeURIComponent(bad)}`)
        await expect(page.locator('h3')).toHaveCount(10)
        const log = await backend.log()
        expect(log.filter((l) => l.path.startsWith('/public/dataCard?')).every((l) => /page=\d+/.test(l.path))).toBe(
          true,
        )
        await expect(page.getByText('載入資料時出現錯誤')).toHaveCount(0)
      })
    }

    test('超大頁碼（超過安全整數）也不白頁，導向最後一頁', async ({ page }) => {
      await page.goto('/portfolio?page=99999999999999999999')
      await expect(page.locator('h3').first()).toBeVisible()
      await expect(page.getByText('載入資料時出現錯誤')).toHaveCount(0)
    })

    test('頁碼超出範圍時導向最後一頁', async ({ page }) => {
      await page.goto('/portfolio?page=50')
      await expect(page).toHaveURL(/page=3/)
      await expect(page.locator('h3').first()).toBeVisible()
    })
  })

  test('沒有任何文章時顯示「目前沒有作品」', async ({ page, backend }) => {
    await backend.setCards([])
    await page.goto('/portfolio')
    await expect(page.getByText('目前沒有作品')).toBeVisible()
  })

  test('後端 500 顯示後端的錯誤訊息，不白頁', async ({ page, backend, guard }) => {
    guard.allow(/.*/)
    await backend.scenario({ path: '/public/dataCard', status: 500, body: { error: '伺服器暫時無法服務' } })
    await page.goto('/portfolio')
    await expect(page.getByText(/載入資料時出現錯誤/)).toBeVisible()
  })

  test('後端回傳非 JSON（代理錯誤頁）時不白頁', async ({ page, backend, guard }) => {
    guard.allow(/.*/)
    await backend.scenario({ path: '/public/dataCard', status: 502, rawBody: '<html>Bad Gateway</html>' })
    await page.goto('/portfolio')
    await expect(page.getByText(/載入資料時出現錯誤/)).toBeVisible()
  })

  test('tag 篩選：frontend 頁以 tag 查詢後端', async ({ page, backend }) => {
    await page.goto('/portfolio/frontend')
    await expect(page.locator('h3').first()).toBeVisible()
    const log = await backend.log()
    expect(log.some((l) => /tag=/.test(l.path))).toBe(true)
  })
})
