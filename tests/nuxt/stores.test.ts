import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { makeCard } from '../helpers'

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

afterEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

describe('authStore（U-P1）', () => {
  it('setToken / removeToken', () => {
    const auth = useAuthStore()
    expect(auth.idToken).toBe('')
    auth.setToken('a.b.c')
    expect(auth.idToken).toBe('a.b.c')
    auth.removeToken()
    expect(auth.idToken).toBe('')
  })

  it('token 寫入 sessionStorage 的 google_id_token，localStorage 沒有任何東西', async () => {
    const auth = useAuthStore()
    auth.setToken('a.b.c')
    await nextTick()
    const raw = sessionStorage.getItem('google_id_token')
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw as string)).toEqual({ idToken: 'a.b.c' })
    expect(localStorage.length).toBe(0)
  })

  it('重新建立 store（重新整理預覽頁）時，從 sessionStorage 還原 token', () => {
    sessionStorage.setItem('google_id_token', JSON.stringify({ idToken: 'restored.token.value' }))
    const pinia = createPinia()
    // pinia.use 要等 pinia 安裝到 app 後才會套用 plugin
    createApp({}).use(pinia)
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    const restored = useAuthStore(pinia)
    expect(restored.idToken).toBe('restored.token.value')
  })
})

describe('loadingStore、hoverStore（U-P3）', () => {
  it('loadingStore：showLoading / hideLoading', () => {
    const loading = useLoadingStore()
    loading.hideLoading()
    expect(loading.isLoading).toBe(false)
    loading.showLoading()
    expect(loading.isLoading).toBe(true)
    loading.hideLoading()
    expect(loading.isLoading).toBe(false)
  })

  it('hoverStore：設定與清除 hoveredCard，hoveredId 跟著變', () => {
    const hover = useHoverStore()
    expect(hover.hoveredId).toBeNull()
    const card = makeCard({ id: 42 })
    hover.setHoveredCard({ id: card.id, title: card.title, images: card.images })
    expect(hover.hoveredCard?.title).toBe('測試文章')
    expect(hover.hoveredId).toBe(42)
    hover.setHoveredCard(null)
    expect(hover.hoveredCard).toBeNull()
    expect(hover.hoveredId).toBeNull()
  })
})
