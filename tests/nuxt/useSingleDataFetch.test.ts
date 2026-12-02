import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, calledUrl, jsonResponse, makeCard, stubFetch } from '../helpers'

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
    '不合法的 ID %j：導向 /error404，沒有呼叫 fetch（U-S1）',
    async (id) => {
      const fetchMock = stubFetch(() => jsonResponse(body()))
      const result = await useSingleDataFetch(id || undefined)
      // 沒給 ID 時改用 route.params.id（測試環境沒有，視為空字串）
      expect(fetchMock).not.toHaveBeenCalled()
      expect(push).toHaveBeenCalledWith('/error404')
      expect(result).toMatchObject({ data: null, error: '無效的 ID' })
    },
  )

  it('合法 ID：請求 /public/dataCard/<id>（U-S2）', async () => {
    const fetchMock = stubFetch(() => jsonResponse(body()))
    const result = await useSingleDataFetch('251201123045')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard/251201123045`)
    expect(result.error).toBe('')
    expect(result.data?.dataCard).toMatchObject({ title: '測試文章' })
    expect(push).not.toHaveBeenCalled()
  })

  it.each([
    [400, '無效的 ID'],
    [404, '找不到文章'],
  ])('回 %i：導向 /error404，回傳後端的錯誤訊息（U-S3）', async (status, error) => {
    stubFetch(() => jsonResponse({ error }, status))
    const result = await useSingleDataFetch('1')
    expect(push).toHaveBeenCalledWith('/error404')
    expect(result).toMatchObject({ data: null, error })
  })

  it('回 500：不導頁，回傳錯誤訊息（U-S4）', async () => {
    stubFetch(() => jsonResponse({ error: '伺服器錯誤' }, 500))
    const result = await useSingleDataFetch('1')
    expect(push).not.toHaveBeenCalled()
    expect(result).toMatchObject({ data: null, error: '伺服器錯誤' })
  })

  it('錯誤 body 不是 JSON：不丟例外，訊息為「API 請求失敗: 502 ...」（U-S5）', async () => {
    stubFetch(() => jsonResponse('<html>Bad Gateway</html>', 502, 'Bad Gateway'))
    const result = await useSingleDataFetch('1')
    expect(result.error).toBe('API 請求失敗: 502 Bad Gateway')
  })

  it('網路錯誤：不丟例外，回傳錯誤訊息（U-S5）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await useSingleDataFetch('1')
    expect(result).toMatchObject({ data: null, error: 'Failed to fetch' })
  })

  it('回 200 但 dataCard 為 null：導向 /error404（U-S6）', async () => {
    stubFetch(() => jsonResponse(body(null)))
    await useSingleDataFetch('1')
    expect(push).toHaveBeenCalledWith('/error404')
  })
})
