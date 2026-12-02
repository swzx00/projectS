import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

describe('useActive（側欄標籤的作用中狀態）', () => {
  it('沒有 ?tag= 時使用預設 tag', async () => {
    await useRouter().push({ path: '/test-path', query: {} })
    const { isActive } = useActive('design')
    expect(isActive('design')).toBe(true)
    expect(isActive('vue')).toBe(false)
  })

  it('?tag=vue 時 vue 為作用中', async () => {
    await useRouter().push({ path: '/test-path', query: { tag: 'vue' } })
    const { isActive } = useActive('frontend')
    expect(isActive('vue')).toBe(true)
    expect(isActive('frontend')).toBe(false)
  })

  it('query 改變後跟著更新，清除 tag 後回到預設', async () => {
    await useRouter().push({ path: '/test-path', query: { tag: 'vue' } })
    const { isActive } = useActive('frontend')
    await useRouter().push({ path: '/test-path', query: { tag: 'css' } })
    await nextTick()
    expect(isActive('css')).toBe(true)
    await useRouter().push({ path: '/test-path', query: {} })
    await nextTick()
    expect(isActive('frontend')).toBe(true)
  })
})
