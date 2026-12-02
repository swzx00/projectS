import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures/test'

// X-3 無障礙掃描（axe-core，WCAG 2.1 A／AA）：serious、critical 的違規一律失敗（零基準）。
// 排除 [data-decorative]：仿 VS Code 狀態列（layouts/frontend.vue）與仿 Photoshop 圖層面板（SideContentDesign.vue）
// 是純裝飾的假介面，屬於 WCAG 1.4.3 的 incidental text，不要求對比；元素本身也加了 aria-hidden。
// 這兩個屬性只能用在沒有實際資訊的裝飾區塊，不可為了通過測試加在一般內容上。
const PAGES = [
  '/',
  '/about',
  '/resume',
  '/portfolio',
  '/portfolio/frontend',
  '/portfolio/design',
  '/portfolio/251201000101',
]

for (const path of PAGES) {
  test(`X-3：${path} 沒有 serious／critical 無障礙違規`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .exclude('[data-decorative]')
      .analyze()
    const serious = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.impact} ${v.id}：${v.help}｜${v.nodes.map((n) => n.target.join(' ')).join('、')}`)
    expect(serious, `${path} 有無障礙違規`).toEqual([])
  })
}
