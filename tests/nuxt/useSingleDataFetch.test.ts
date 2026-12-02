import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, calledUrl, jsonResponse, makeCard, stubFetch } from '../helpers'

// useSingleDataFetch 不負責導頁：notFound 為 true 時由頁面導向 /error404（見 articlePage.test.ts）
let push: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const body = (card: unknown = makeCard()) => ({ totalCount: 1, page: 1, perPage: 10, dataCard: card })

describe('useSingleDataFetch（單篇文章）', () => {
  it.each(['abc', '..', '../admin/preview/1', '..%2Fadmin', '1234567890123456789', '1e3', ''])(
    '不合法的 ID %j：notFound，沒有呼叫 fetch（U-S1）',
    async (id) => {
      const fetchMock = stubFetch(() => jsonResponse(body()))
      const result = await useSingleDataFetch(id)
      expect(fetchMock).not.toHaveBeenCalled()
      expect(result).toMatchObject({ data: null, error: '無效的 ID', notFound: true })
    },
  )

  it('合法 ID：請求 /public/dataCard/<id>（U-S2）', async () => {
    const fetchMock = stubFetch(() => jsonResponse(body()))
    const result = await useSingleDataFetch('251201123045')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard/251201123045`)
    expect(result.error).toBe('')
    expect(result.notFound).toBeFalsy()
    expect(result.data?.dataCard).toMatchObject({ title: '測試文章' })
  })

  it.each([
    [400, '無效的 ID'],
    [404, '找不到文章'],
  ])('回 %i：notFound，回傳後端的錯誤訊息（U-S3）', async (status, error) => {
    stubFetch(() => jsonResponse({ error }, status))
    const result = await useSingleDataFetch('1')
    expect(result).toMatchObject({ data: null, error, status, notFound: true })
  })

  it('回 500：不是 notFound，回傳錯誤訊息（U-S4）', async () => {
    stubFetch(() => jsonResponse({ error: '伺服器錯誤' }, 500))
    const result = await useSingleDataFetch('1')
    expect(result).toMatchObject({ data: null, error: '伺服器錯誤', status: 500, notFound: false })
  })

  it('錯誤 body 不是 JSON：不丟例外，訊息為「API 請求失敗: 502 ...」（U-S5）', async () => {
    stubFetch(() => jsonResponse('<html>Bad Gateway</html>', 502, 'Bad Gateway'))
    const result = await useSingleDataFetch('1')
    expect(result.error).toBe('API 請求失敗: 502 Bad Gateway')
    expect(result.notFound).toBe(false)
  })

  it('網路錯誤：不丟例外，回傳錯誤訊息（U-S5）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await useSingleDataFetch('1')
    expect(result).toMatchObject({ data: null, error: 'Failed to fetch' })
    expect(result.notFound).toBeFalsy()
  })

  it('回 200 但 dataCard 為 null：notFound（U-S6）', async () => {
    stubFetch(() => jsonResponse(body(null)))
    const result = await useSingleDataFetch('1')
    expect(result.notFound).toBe(true)
  })

  it('不會自行導頁（由頁面處理）', async () => {
    stubFetch(() => jsonResponse({ error: 'x' }, 404))
    await useSingleDataFetch('1')
    expect(push).not.toHaveBeenCalled()
  })
})
