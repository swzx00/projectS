import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

let push: ReturnType<typeof vi.spyOn>

beforeEach(async () => {
  push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

const make = (total: number | null, perPage: number | null, page: number) =>
  usePagination(ref(total), ref(perPage), ref(page))

describe('usePagination：頁碼視窗（U-G1、U-G2）', () => {
  it('totalCount 或 perPage 為 null：totalPages 為 0、pagesArray 為空', () => {
    for (const p of [make(null, 10, 1), make(25, null, 1), make(null, null, 1)]) {
      expect(p.totalPages.value).toBe(0)
      expect(p.pagesArray.value).toEqual([])
    }
  })

  it.each([
    [0, 0, []],
    [1, 1, [1]],
    [10, 1, [1]],
    [50, 5, [1, 2, 3, 4, 5]],
    [51, 6, [1, 2, 3, 4, 5]],
  ])('總筆數 %i（共 %i 頁）、目前第 1 頁', (count, totalPages, pages) => {
    const p = make(count, 10, 1)
    expect(p.totalPages.value).toBe(totalPages)
    expect(p.pagesArray.value).toEqual(pages)
  })

  it.each([
    // 共 10 頁
    [1, [1, 2, 3, 4, 5]],
    [2, [1, 2, 3, 4, 5]],
    [3, [1, 2, 3, 4, 5]],
    [4, [2, 3, 4, 5, 6]],
    [5, [3, 4, 5, 6, 7]],
    [7, [5, 6, 7, 8, 9]],
    [8, [6, 7, 8, 9, 10]],
    [9, [6, 7, 8, 9, 10]],
    [10, [6, 7, 8, 9, 10]],
  ])('共 10 頁，目前第 %i 頁：顯示 %j（最多 5 個、不超出範圍、不重複）', (page, pages) => {
    const p = make(100, 10, page)
    expect(p.pagesArray.value).toEqual(pages)
    expect(new Set(p.pagesArray.value).size).toBe(p.pagesArray.value.length)
    expect(p.pagesArray.value.every((n) => n >= 1 && n <= 10)).toBe(true)
  })

  it('共 6 頁的邊界：第 3 頁與第 4 頁', () => {
    expect(make(60, 10, 3).pagesArray.value).toEqual([1, 2, 3, 4, 5])
    expect(make(60, 10, 4).pagesArray.value).toEqual([2, 3, 4, 5, 6])
  })

  it('gapPage 為總頁數減目前頁', () => {
    expect(make(100, 10, 4).gapPage.value).toBe(6)
    expect(make(100, 10, 10).gapPage.value).toBe(0)
  })

  it('perPage 不是整除時進位（25 筆、每頁 10 → 3 頁）', () => {
    expect(make(25, 10, 1).totalPages.value).toBe(3)
  })
})

describe('usePagination：gotoPage（U-G3～U-G6）', () => {
  it.each([
    ['next', 1, 100, 2],
    ['next', 10, 100, 10],
    ['prev', 5, 100, 4],
    ['prev', 1, 100, 1],
    ['first', 7, 100, 1],
    ['last', 2, 100, 10],
    ['more', 3, 100, 8],
    ['more', 8, 100, 10],
    [4, 1, 100, 4],
  ])('gotoPage(%j)：從第 %i 頁（%i 筆）→ 第 %i 頁', (action, from, count, expected) => {
    const p = make(count, 10, from)
    p.gotoPage(action as number | string)
    expect(p.currentPage.value).toBe(expected)
    expect(push).toHaveBeenCalledTimes(1)
    expect(push.mock.calls[0]![0]).toMatchObject({ query: { page: String(expected) } })
  })

  it('未知參數：console.warn、不導頁', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const p = make(100, 10, 3)
    p.gotoPage('abc')
    expect(warn).toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
    expect(p.currentPage.value).toBe(3)
  })

  it('外部頁碼改變（上一頁、側欄標籤）：currentPage 跟著同步', async () => {
    const page = ref(1)
    const p = usePagination(ref(100), ref(10), page)
    page.value = 6
    await nextTick()
    expect(p.currentPage.value).toBe(6)
  })
})
