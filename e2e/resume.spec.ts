import { expect, test } from './fixtures/test'

test.describe('履歷', () => {
  test('/api/dataResume 回傳 JSON 且結構完整 @cross', async ({ request }) => {
    const res = await request.get('/api/dataResume')
    expect(res.status()).toBe(200)
    const json = await res.json()
    expect(typeof json).toBe('object')
    expect(Object.keys(json).length).toBeGreaterThan(0)
  })

  test('履歷頁顯示內容 @cross', async ({ page }) => {
    await page.goto('/resume')
    await expect(page.locator('main, body').first()).toContainText(/\S/)
  })
})
