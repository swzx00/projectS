import type { Page } from '@playwright/test'
import { ADMIN, EVIL, TOKEN, expect, test } from './fixtures/test'

const openPreview = async (page: Page, origin: string, query = '') => {
  await page.goto(`${origin}/?${query}`)
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('#open')])
  return popup
}

test.describe('預覽頁與 postMessage 交握', () => {
  test('後台開啟預覽：ready → token → 顯示草稿 @cross', async ({ page, backend }) => {
    const popup = await openPreview(page, ADMIN)
    await expect(popup.getByText(/載入中|預覽/).first()).toBeVisible()
    await expect(popup).toHaveTitle(/預覽/)
    const log = await backend.log()
    expect(log.some((l) => l.path.startsWith('/admin/preview/') && l.authorization === `Bearer ${TOKEN}`)).toBe(true)
  })

  test('SEC-3：惡意來源推送 token 不被採用', async ({ page, backend, guard }) => {
    guard.allow(/.*/)
    const popup = await openPreview(page, EVIL, 'auto=0')
    await page.click('#push-token')
    await popup.waitForURL(/error404/, { timeout: 15_000 })
    const log = await backend.log()
    expect(log.filter((l) => l.path.startsWith('/admin/preview/'))).toEqual([])
  })

  test('沒有 opener（直接開網址）導向 404', async ({ page, backend, guard }) => {
    guard.allow(/.*/)
    await page.goto('/preview/251201000000')
    await expect(page).toHaveURL(/error404/, { timeout: 15_000 })
    expect((await backend.log()).filter((l) => l.path.startsWith('/admin/preview/'))).toEqual([])
  })

  test('401：token 失效時移除並導向 404', async ({ page, guard }) => {
    guard.allow(/.*/)
    const popup = await openPreview(page, ADMIN, 'token=bad-token')
    await popup.waitForURL(/error404/, { timeout: 15_000 })
    const stored = await popup.evaluate(() => sessionStorage.getItem('google_id_token'))
    expect(stored === null || !stored.includes('bad-token')).toBe(true)
  })

  test('403：已上線文章導向 /portfolio/<id>', async ({ page, backend }) => {
    await backend.scenario({ path: '/admin/preview/', status: 403, body: { error: '只能預覽草稿' } })
    const popup = await openPreview(page, ADMIN)
    await popup.waitForURL(/\/portfolio\/251201000000/, { timeout: 15_000 })
  })

  test('後台登出時預覽頁清除 token', async ({ page, guard }) => {
    guard.allow(/.*/)
    const popup = await openPreview(page, ADMIN)
    await expect(popup).toHaveTitle(/預覽/)
    await page.click('#logout')
    await popup.waitForURL(/error404/, { timeout: 15_000 })
  })

  test('token 存在 sessionStorage，不寫入 localStorage', async ({ page }) => {
    const popup = await openPreview(page, ADMIN)
    await expect(popup).toHaveTitle(/預覽/)
    const result = await popup.evaluate(() => ({
      local: Object.keys(localStorage).filter((k) => /token/i.test(k)),
      session: sessionStorage.getItem('google_id_token'),
    }))
    expect(result.local).toEqual([])
    expect(result.session).toContain(TOKEN)
  })
})
