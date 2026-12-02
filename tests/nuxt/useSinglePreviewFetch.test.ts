import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, FAKE_TOKEN, calledUrl, jsonResponse, makeCard, stubFetch } from '../helpers'

const body = () => ({ totalCount: 1, page: 1, perPage: 10, dataCard: makeCard({ status: 0 }) })

beforeEach(() => {
  useAuthStore().setToken(FAKE_TOKEN)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  useAuthStore().removeToken()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useSinglePreviewFetch（預覽，帶 Bearer token）', () => {
  it.each(['abc', '..', '../auth/logout', '..%2Fauth', '1234567890123456789'])(
    '不合法的 ID %j：回 status 400，沒有呼叫 fetch（不會把 token 送到別的路徑）（U-V1）',
    async (id) => {
      const fetchMock = stubFetch(() => jsonResponse(body()))
      const result = await useSinglePreviewFetch(id)
      expect(fetchMock).not.toHaveBeenCalled()
      expect(result).toMatchObject({ data: null, error: '無效的 ID', status: 400 })
    },
  )

  it('合法 ID：請求 /admin/preview/<id> 並帶 Authorization: Bearer（U-V2）', async () => {
    const fetchMock = stubFetch(() => jsonResponse(body()))
    const result = await useSinglePreviewFetch('251201123045')
    expect(calledUrl(fetchMock)).toBe(`${API}/admin/preview/251201123045`)
    const headers = fetchMock.mock.calls[0]![1]!.headers as Record<string, string>
    expect(headers.Authorization).toBe(`Bearer ${FAKE_TOKEN}`)
    expect(result).toMatchObject({ error: '', status: 200 })
    expect(result.data?.dataCard).toMatchObject({ status: 0 })
  })

  it('回 401：移除 token（U-V3）', async () => {
    stubFetch(() => jsonResponse({ error: 'token 已過期' }, 401))
    const result = await useSinglePreviewFetch('1')
    expect(useAuthStore().idToken).toBe('')
    expect(result).toMatchObject({ error: 'token 已過期', status: 401 })
  })

  it('回 401，但等待期間 token 已被換成新的：不移除新 token（U-V4）', async () => {
    stubFetch(() => {
      // 模擬等待回應期間，後台送來新的 token
      useAuthStore().setToken('new.token.value')
      return jsonResponse({ error: '過期' }, 401)
    })
    await useSinglePreviewFetch('1')
    expect(useAuthStore().idToken).toBe('new.token.value')
  })

  it.each([
    [403, '此文章已上線'],
    [404, '找不到文章'],
    [500, '伺服器錯誤'],
  ])('回 %i：不移除 token，回傳 status 與訊息（U-V5）', async (status, error) => {
    stubFetch(() => jsonResponse({ error }, status))
    const result = await useSinglePreviewFetch('1')
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
    expect(result).toMatchObject({ error, status })
  })

  it('錯誤 body 不是 JSON：訊息為「API 請求失敗: 502」', async () => {
    stubFetch(() => jsonResponse('<html>Bad Gateway</html>', 502))
    const result = await useSinglePreviewFetch('1')
    expect(result).toMatchObject({ error: 'API 請求失敗: 502', status: 502, data: null })
  })

  it('TypeError: Failed to fetch：訊息為「無法連接至伺服器…」，status 為 undefined（U-V6）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await useSinglePreviewFetch('1')
    expect(result.error).toContain('無法連接至伺服器')
    expect(result.status).toBeUndefined()
  })

  it('其他例外：回傳該例外的訊息', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('boom')))
    const result = await useSinglePreviewFetch('1')
    expect(result.error).toBe('boom')
  })
})
