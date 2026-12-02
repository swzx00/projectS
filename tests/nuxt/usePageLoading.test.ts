import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'

const mountWith = async (pending: Ref<boolean>) =>
  mountSuspended(
    defineComponent({
      setup() {
        usePageLoading(pending)
        return () => h('div')
      },
    }),
  )

beforeEach(() => {
  useLoadingStore().showLoading()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('usePageLoading（U-L7、U-L8）', () => {
  it('pending 為 true：Loading 維持開啟；變為 false 時關閉', async () => {
    const pending = ref(true)
    await mountWith(pending)
    expect(useLoadingStore().isLoading).toBe(true)
    pending.value = false
    await nextTick()
    expect(useLoadingStore().isLoading).toBe(false)
  })

  it('一開始 pending 就是 false（immediate）：立刻關閉', async () => {
    await mountWith(ref(false))
    expect(useLoadingStore().isLoading).toBe(false)
  })

  it('還在載入就卸載、下一頁沒有 waitForData：關閉 Loading', async () => {
    vi.spyOn(useRouter(), 'currentRoute', 'get').mockReturnValue(ref({ meta: {} }) as never)
    const wrapper = await mountWith(ref(true))
    wrapper.unmount()
    expect(useLoadingStore().isLoading).toBe(false)
  })

  it('還在載入就卸載、下一頁有 waitForData：不關閉（由下一頁自己關閉）', async () => {
    vi.spyOn(useRouter(), 'currentRoute', 'get').mockReturnValue(ref({ meta: { waitForData: true } }) as never)
    const wrapper = await mountWith(ref(true))
    wrapper.unmount()
    expect(useLoadingStore().isLoading).toBe(true)
  })

  it('載入完成後才卸載：不重複處理', async () => {
    const pending = ref(true)
    const wrapper = await mountWith(pending)
    pending.value = false
    await nextTick()
    useLoadingStore().showLoading() // 下一頁已開啟自己的 Loading
    wrapper.unmount()
    expect(useLoadingStore().isLoading).toBe(true)
  })
})
