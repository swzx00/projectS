import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures/test'

// X-3 無障礙掃描（axe-core，WCAG 2.1 A／AA）：只看 serious、critical。
// 既有違規列在 KNOWN（baseline），只擋「新增」的規則；修好後要把該規則從 KNOWN 移除，避免日後退步沒被發現。
// 既有違規會以 annotation 顯示在測試報告（HTML report）。
const KNOWN: Record<string, string[]> = {
  '/': [],
  // 後台登入連結（鎖頭圖示）沒有可辨識的文字
  '/about': ['link-name'],
  '/resume': ['color-contrast', 'link-name'],
  '/portfolio': ['color-contrast', 'link-name'],
  '/portfolio/frontend': ['color-contrast', 'link-name'],
  '/portfolio/design': ['color-contrast', 'link-name'],
  '/portfolio/251201000101': ['color-contrast', 'link-name'],
}

for (const [path, known] of Object.entries(KNOWN)) {
  test(`X-3：${path} 沒有新增的 serious／critical 無障礙違規`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')

    for (const v of serious.filter((v) => known.includes(v.id))) {
      const summary = `${v.impact} ${v.id}（${v.nodes.length} 處）：${v.help}`
      test.info().annotations.push({ type: '既有無障礙違規', description: summary })
    }

    const added = serious
      .filter((v) => !known.includes(v.id))
      .map((v) => `${v.impact} ${v.id}：${v.help}｜${v.nodes.map((n) => n.target.join(' ')).join('、')}`)
    expect(added, `${path} 出現新的無障礙違規`).toEqual([])
  })
}
