import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, FAKE_TOKEN, calledUrl, jsonResponse, stubFetch } from '../helpers'

let errorLog: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useGoogleTokenValid（/auth/verify）', () => {
  it('空 token：不呼叫 fetch（U-T1）', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ valid: true }))
    expect(await useGoogleTokenValid('')).toEqual({ valid: false, error: 'No token provided' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('200 { valid: true }：valid（U-T2）', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ valid: true }))
    expect(await useGoogleTokenValid(FAKE_TOKEN)).toEqual({ valid: true })
    expect(calledUrl(fetchMock)).toBe(`${API}/auth/verify`)
    const init = fetchMock.mock.calls[0]![1]!
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ token: FAKE_TOKEN })
  })

  it('401：回傳 status 401，且不寫 console.error（U-T3）', async () => {
    stubFetch(() => jsonResponse({ error: '過期' }, 401))
    const result = await useGoogleTokenValid(FAKE_TOKEN)
    expect(result).toMatchObject({ valid: false, status: 401 })
    expect(errorLog).not.toHaveBeenCalled()
  })

  it.each([
    ['400', () => jsonResponse({ error: 'bad' }, 400)],
    ['500', () => jsonResponse({ error: 'oops' }, 500)],
    ['回應格式不對（200 但沒有 valid 也沒有 error）', () => jsonResponse({})],
  ])('%s：valid 為 false 但沒有 status 401（U-T4）', async (_name, respond) => {
    stubFetch(respond)
    const result = await useGoogleTokenValid(FAKE_TOKEN)
    expect(result.valid).toBe(false)
    expect(result.status).not.toBe(401)
  })

  it('200 { valid: false, error }：回傳後端的 error', async () => {
    stubFetch(() => jsonResponse({ valid: false, error: '已登出' }))
    expect(await useGoogleTokenValid(FAKE_TOKEN)).toEqual({ valid: false, error: '已登出' })
  })

  it('網路錯誤：valid 為 false，沒有 status 401（U-T4）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await useGoogleTokenValid(FAKE_TOKEN)
    expect(result).toMatchObject({ valid: false, error: 'Failed to fetch' })
    expect(result.status).toBeUndefined()
  })
})
