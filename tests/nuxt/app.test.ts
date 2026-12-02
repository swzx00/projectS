import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mountSuspended } from '@nuxt/test-utils/runtime'
import App from '../../app.vue'
import { FAKE_TOKEN, jsonResponse, stubFetch } from '../helpers'

// Vercel Analytics 與 Speed Insights 會注入外部腳本，測試中換成空元件
vi.mock('@vercel/analytics/nuxt', () => ({ Analytics: { render: () => null } }))
vi.mock('@vercel/speed-insights/nuxt', () => ({ SpeedInsights: { render: () => null } }))
mockComponent('NuxtPage', { render: () => null })
mockComponent('NuxtLayout', { render: () => null })

const mounted: { unmount: () => void }[] = []
const mountApp = async () => {
  const wrapper = await mountSuspended(App)
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  useAuthStore().removeToken()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  useAuthStore().removeToken()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('app.vue：token 驗證（U-T3～U-T5）', () => {
  it('沒有 token：不呼叫 /auth/verify', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ valid: true }))
    await mountApp()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('有 token 且驗證通過：保留 token', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ valid: true }))
    useAuthStore().setToken(FAKE_TOKEN)
    await mountApp()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('回 401：移除 token', async () => {
    stubFetch(() => jsonResponse({ error: '過期' }, 401))
    useAuthStore().setToken(FAKE_TOKEN)
    await mountApp()
    expect(useAuthStore().idToken).toBe('')
  })

  it.each([
    ['400', () => jsonResponse({ error: 'bad' }, 400)],
    ['500', () => jsonResponse({ error: 'oops' }, 500)],
  ])('回 %s：保留 token', async (_name, respond) => {
    stubFetch(respond)
    useAuthStore().setToken(FAKE_TOKEN)
    await mountApp()
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('網路錯誤：保留 token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    useAuthStore().setToken(FAKE_TOKEN)
    await mountApp()
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('驗證期間 token 被換成新的，之後回 401：不移除新 token（新 token 另外驗證）', async () => {
    let call = 0
    const fetchMock = stubFetch(() => {
      if (++call > 1) return jsonResponse({ valid: true })
      useAuthStore().setToken('new.token.value')
      return jsonResponse({ error: '過期' }, 401)
    })
    useAuthStore().setToken(FAKE_TOKEN)
    await mountApp()
    expect(useAuthStore().idToken).toBe('new.token.value')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('token 之後才變動（後台送來）：對新 token 再驗證一次', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ valid: true }))
    await mountApp()
    useAuthStore().setToken(FAKE_TOKEN)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
