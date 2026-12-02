import { describe, expect, it } from 'vitest'

describe('nuxt env', () => {
  it('auto import works', () => {
    const store = useLoadingStore()
    store.showLoading()
    expect(store.isLoading).toBe(true)
  })
})
