import { describe, expect, it } from 'vitest'
import { toMetaDescription } from '../../composables/articleSeo'

describe('toMetaDescription（F-4 文章頁 description）', () => {
  it('換行與連續空白合併成一個空格，去掉前後空白', () => {
    expect(toMetaDescription('  第一行\n\n第二行\t 第三行  ')).toBe('第一行 第二行 第三行')
  })

  it('未超過長度時原樣回傳', () => {
    expect(toMetaDescription('a'.repeat(120))).toBe('a'.repeat(120))
  })

  it('超過長度時截斷並加上「…」', () => {
    expect(toMetaDescription('字'.repeat(130))).toBe(`${'字'.repeat(120)}…`)
  })

  it('截斷處的空白會去掉', () => {
    expect(toMetaDescription(`${'a'.repeat(9)} bcd`, 10)).toBe(`${'a'.repeat(9)}…`)
  })

  it('以字元計算，不會切壞 emoji', () => {
    expect(toMetaDescription('😀'.repeat(5), 3)).toBe('😀😀😀…')
  })

  it('HTML 字串照原樣當文字（輸出時由 head 跳脫）', () => {
    expect(toMetaDescription('<script>alert(1)</script>')).toBe('<script>alert(1)</script>')
  })

  it.each([undefined, null, 123])('不是字串（%s）時回傳空字串', (value) => {
    expect(toMetaDescription(value)).toBe('')
  })
})
