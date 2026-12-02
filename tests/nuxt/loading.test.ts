import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'

// 只替換 useNuxtApp 的 isHydrating（loading middleware 以它判斷是否在 hydration 期間）
const hydrating = vi.hoisted(() => ({ value: false }))
mockNuxtImport('useNuxtApp', (original) => () => {
  const app = original()
  return new Proxy(app, {
    get: (target, key, receiver) => (key === 'isHydrating' ? hydrating.value : Reflect.get(target, key, receiver)),
  })
})

const route = (path: string, meta: Record<string, unknown> = {}) =>
  ({ path, meta, matched: [{}] }) as unknown as RouteLocationNormalized

const run = async (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
  const mod = await import('../../middleware/loading')
  return (mod.default as (to: RouteLocationNormalized, from: RouteLocationNormalized) => unknown)(to, from)
}

beforeEach(() => {
  vi.useFakeTimers()
  hydrating.value = false
  useLoadingStore().hideLoading()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('middleware/loading（U-L1～U-L6）', () => {
  it('換到不同頁、沒有 waitForData：開啟，350 ms 後關閉', async () => {
    await run(route('/about'), route('/'))
    const store = useLoadingStore()
    expect(store.isLoading).toBe(true)
    vi.advanceTimersByTime(349)
    expect(store.isLoading).toBe(true)
    vi.advanceTimersByTime(1)
    expect(store.isLoading).toBe(false)
  })

  it('有 waitForData：開啟，但不排程關閉', async () => {
    await run(route('/portfolio', { waitForData: true }), route('/'))
    vi.advanceTimersByTime(10_000)
    expect(useLoadingStore().isLoading).toBe(true)
  })

  it('同頁只改 query、非 hydration 期間：不開啟', async () => {
    await run(route('/portfolio', { waitForData: true }), route('/portfolio'))
    expect(useLoadingStore().isLoading).toBe(false)
  })

  it('同頁、hydration 期間：仍要開啟並排程關閉（CLAUDE.md 記錄的坑）', async () => {
    hydrating.value = true
    await run(route('/about'), route('/about'))
    const store = useLoadingStore()
    expect(store.isLoading).toBe(true)
    vi.advanceTimersByTime(350)
    expect(store.isLoading).toBe(false)
  })

  it('連續導頁：舊計時器被清掉，不會提早關閉新頁面的 Loading', async () => {
    await run(route('/about'), route('/'))
    vi.advanceTimersByTime(300)
    await run(route('/resume'), route('/about'))
    vi.advanceTimersByTime(100) // 距離第一次已 400 ms，但第二次才過 100 ms
    expect(useLoadingStore().isLoading).toBe(true)
    vi.advanceTimersByTime(250)
    expect(useLoadingStore().isLoading).toBe(false)
  })

  it('連續導頁後第二頁有 waitForData：第一頁的計時器被清掉，不會關閉', async () => {
    await run(route('/about'), route('/'))
    await run(route('/portfolio', { waitForData: true }), route('/about'))
    vi.advanceTimersByTime(5000)
    expect(useLoadingStore().isLoading).toBe(true)
  })
})
