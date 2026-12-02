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
})
