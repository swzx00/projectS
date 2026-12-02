import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, stubFetch } from '../helpers'

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useDataResumeFetch（/api/dataResume）', () => {
  it('成功：回傳 dataResume', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ dataResume: [{ id: '1' }], error: null }))
    const result = await useDataResumeFetch()
    expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/dataResume')
    expect(result.data).toEqual([{ id: '1' }])
    expect(result.error).toBeNull()
  })

  it('HTTP 錯誤：訊息為「API 請求失敗: 500 ...」', async () => {
    stubFetch(() => jsonResponse({}, 500, 'Internal Server Error'))
    const result = await useDataResumeFetch()
    expect(result.data).toBeNull()
    expect(result.error).toBe('API 請求失敗: 500 Internal Server Error')
  })

  it('回應沒有 dataResume 也沒有 error：無效的資料格式', async () => {
    stubFetch(() => jsonResponse({}))
    const result = await useDataResumeFetch()
    expect(result.error).toBe('無效的資料格式')
  })

  it('網路錯誤：回傳錯誤訊息', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await useDataResumeFetch()
    expect(result).toMatchObject({ data: null, error: 'Failed to fetch' })
  })
})
