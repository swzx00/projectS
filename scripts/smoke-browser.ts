// 部署後冒煙測試（smoke.yml 的 S5、S6）：用 Chromium 唯讀開啟前台，不登入、不送出任何資料。
// S5：開 /、/portfolio、第一篇文章，沒有 console error 與 hydration 警告、Loading 關閉、圖片載入成功。
// S6：直接開 /preview/1（沒有 opener），不可送出帶 Authorization 的請求。
// 用法：BASE_URL=https://swzx00.vercel.app node scripts/smoke-browser.ts
// 結果以 JSON 輸出到 stdout，有失敗時 exit 1。
import { chromium } from '@playwright/test'

const BASE_URL = process.env.BASE_URL
if (!BASE_URL) {
  console.error('需要 BASE_URL')
  process.exit(2)
}

interface Check {
  id: string
  name: string
  expected: string
  actual: string
  ok: boolean
}

const checks: Check[] = []
const add = (id: string, name: string, expected: string, actual: string, ok: boolean) =>
  checks.push({ id, name, expected, actual, ok })

// 開發環境有 Vercel Authentication 保護：只對前台自己的網址帶上 bypass 標頭，不送給外部網站
const BYPASS_SECRET = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
const ORIGIN = new URL(BASE_URL).origin

const browser = await chromium.launch()
try {
  const context = await browser.newContext()
  if (BYPASS_SECRET) {
    await context.route(`${ORIGIN}/**`, (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          'x-vercel-protection-bypass': BYPASS_SECRET,
          'x-vercel-set-bypass-cookie': 'true',
        },
      }),
    )
  }

  const open = async (path: string) => {
    const page = await context.newPage()
    const errors: string[] = []
    const authorized: string[] = []
    const failedImages: string[] = []
    page.on('console', (message) => {
      const text = message.text()
      // CSP 目前是 Report-Only，違規只是 info／warning，不算錯誤
      if (message.type() === 'error' || /hydration/i.test(text)) errors.push(text.slice(0, 200))
    })
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)))
    page.on('request', (request) => {
      if (request.headers().authorization) authorized.push(request.url())
    })
    page.on('requestfailed', (request) => {
      if (request.resourceType() === 'image') failedImages.push(request.url())
    })
    page.on('response', (response) => {
      if (response.request().resourceType() === 'image' && response.status() >= 400) failedImages.push(response.url())
    })
    await page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle', timeout: 30_000 })
    return { page, errors, authorized, failedImages }
  }

  // S5：首頁與列表
  for (const [id, path] of [
    ['S5a', '/'],
    ['S5b', '/portfolio'],
  ] as const) {
    const { page, errors } = await open(path)
    add(
      id,
      `${path} 沒有 console error / hydration 警告`,
      '0 筆',
      errors.length ? errors.join(' ; ') : '0 筆',
      !errors.length,
    )
    await page.close()
  }

  // S5c：第一篇文章
  {
    const { page } = await open('/portfolio')
    const href = await page
      .locator('a[href^="/portfolio/"]:not([href$="/frontend"]):not([href$="/design"])')
      .first()
      .getAttribute('href')
    await page.close()
    if (!href) {
      add('S5c', '列表有文章可點', '至少 1 篇', '0 篇', false)
    } else {
      const { page: article, errors, failedImages } = await open(href)
      add(
        'S5c',
        `${href} 沒有 console error / hydration 警告`,
        '0 筆',
        errors.length ? errors.join(' ; ') : '0 筆',
        !errors.length,
      )
      add('S5d', `${href} 圖片載入成功`, '0 張失敗', `${failedImages.length} 張失敗`, !failedImages.length)
      const loading = await article.locator('[class*="loading" i]:visible').count()
      add('S5e', 'Loading 畫面已關閉', '0', String(loading), loading === 0)
      await article.close()
    }
  }

  // S6：沒有 opener 的預覽頁
  {
    const { page, authorized } = await open('/preview/1')
    // 預覽頁最多等 6 秒的 token，之後顯示未授權並導向 404
    await page.waitForURL(/error404/, { timeout: 20_000 }).catch(() => undefined)
    add(
      'S6a',
      '/preview/1（沒有 opener）送出帶 Authorization 的請求',
      '0 個',
      `${authorized.length} 個`,
      !authorized.length,
    )
    add(
      'S6b',
      '/preview/1（沒有 opener）導向 /error404',
      '/error404',
      new URL(page.url()).pathname,
      /error404/.test(page.url()),
    )
    await page.close()
  }
} catch (error) {
  add('S5', 'Playwright 執行', '完成', error instanceof Error ? error.message.slice(0, 200) : String(error), false)
} finally {
  await browser.close()
}

console.log(JSON.stringify(checks))
process.exit(checks.every((c) => c.ok) ? 0 : 1)
