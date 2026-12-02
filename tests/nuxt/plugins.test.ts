import { afterEach, describe, expect, it, vi } from 'vitest'
import clearLegacyToken from '../../plugins/clear-legacy-token.client'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

// defineNuxtPlugin 會回傳帶有 setup 的物件；這裡直接執行它
const runPlugin = async () => {
  const plugin = clearLegacyToken as unknown as (app: unknown) => unknown
  return await plugin(useNuxtApp())
}

describe('clear-legacy-token（U-P2、E-P9）', () => {
  it('移除 localStorage 殘留的舊版 google_id_token，其他項目不動', async () => {
    localStorage.setItem('google_id_token', 'legacy-token')
    localStorage.setItem('other', 'keep')
    await runPlugin()
    expect(localStorage.getItem('google_id_token')).toBeNull()
    expect(localStorage.getItem('other')).toBe('keep')
  })

  it('沒有殘留時不報錯', async () => {
    await expect(runPlugin()).resolves.not.toThrow()
  })

  it('localStorage 會丟例外時（隱私模式）不中斷', async () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    await expect(runPlugin()).resolves.not.toThrow()
  })
})
