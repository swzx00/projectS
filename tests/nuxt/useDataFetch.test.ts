import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { API, calledUrl, jsonResponse, makeList, stubFetch } from '../helpers'

// 使用真正的 router：以 router.push 設定 URL query（useDataFetch 從 query 讀頁碼與 tag），
// 並把 router.replace 換成替身，確認「超出範圍導向最後一頁」的呼叫
let routerReplace: ReturnType<typeof vi.spyOn>
// mountSuspended 會以 router.replace('/') 初始化頁面，所以只檢查「帶 query 的導頁」
const setQuery = async (query: Record<string, unknown> = {}) => {
  await useRouter().push({ path: '/test-path', query: query as Record<string, string> })
}

type FetchResult = ReturnType<typeof useDataFetch>

// 記住掛載的元件，測試結束時卸載，避免前一個測試的請求延遲到下一個測試才送出
let wrapper: { unmount: () => void } | undefined

// 在元件裡呼叫 composable（useAsyncData 需要 Nuxt 與元件的執行環境）
const mountFetch = async (defaultTag: string) => {
  let result!: FetchResult
  wrapper = await mountSuspended(
    defineComponent({
      setup() {
        result = useDataFetch(defaultTag)
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  return result
}

beforeEach(async () => {
  routerReplace?.mockRestore()
  routerReplace = vi.spyOn(useRouter(), 'replace').mockResolvedValue(undefined as never)
  await setQuery()
  clearNuxtData()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  // 先卸載並等待未完成的請求，再還原 fetch，請求才不會落到下一個測試的 mock
  wrapper?.unmount()
  wrapper = undefined
  await flushPromises()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useDataFetch：頁碼（U-F1～U-F3）', () => {
  it.each([
    ['2', 2],
    [' 3 ', 3],
    ['2.9', 2],
  ])('?page=%j 送出 page=%i', async (page, expected) => {
    await setQuery({ page })
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?page=${expected}`)
  })

  it.each([
    ['0', '0'],
    ['-1', '-1'],
    ['abc', 'abc'],
    ['空字串', ''],
    ['Infinity', 'Infinity'],
    ['NaN', 'NaN'],
    ['陣列（?page=2&page=3）', ['2', '3']],
    ['沒有 page', undefined],
  ])('不合法的頁碼（%s）一律送出 page=1', async (_name, page) => {
    await setQuery(page === undefined ? {} : { page })
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?page=1`)
  })

  it('記錄目前行為：?page=1e3 解析成 1000（交給超出範圍導頁處理）', async () => {
    await setQuery({ page: '1e3' })
    const fetchMock = stubFetch(() => jsonResponse(makeList({ dataCard: [] })))
    await mountFetch('')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?page=1000`)
  })
})

describe('useDataFetch：tag（U-F4～U-F6）', () => {
  it('預設 tag（空字串）忽略 ?tag=', async () => {
    await setQuery({ tag: 'vue' })
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?page=1`)
  })

  it('frontend 預設送出固定的 tag 清單', async () => {
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('frontend')
    expect(calledUrl(fetchMock)).toBe(
      `${API}/public/dataCard?tag=nuxt,vue,tailwind,bootstrap,html,css,typescript,javascript,edm&page=1`,
    )
  })

  it('design 預設送出固定的 tag 清單（video card 已編碼）', async () => {
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('design')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?tag=web,edm,banner,video%20card,printed&page=1`)
  })

  it.each([
    ['vue', 'vue'],
    ['a&b', 'a%26b'],
    ['../x', '..%2Fx'],
    ['<script>', '%3Cscript%3E'],
    ['video card', 'video%20card'],
    ['a=1&page=9', 'a%3D1%26page%3D9'],
  ])('?tag=%s 以 encodeURIComponent 送出，不會多出參數', async (tag, encoded) => {
    await setQuery({ tag })
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('frontend')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?tag=${encoded}&page=1`)
  })

  it('超長 tag（2000 字）照樣編碼送出（長度限制由後端處理）', async () => {
    await setQuery({ tag: 'a'.repeat(2000) })
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('design')
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard?tag=${'a'.repeat(2000)}&page=1`)
  })
})

describe('useDataFetch：錯誤處理（U-F7～U-F9）', () => {
  it('回 400 且 body 有 { error }：使用後端的訊息', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ error: '無效的 tag' }, 400, 'Bad Request'))
    const result = await mountFetch('frontend')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.error.value?.message).toBe('無效的 tag')
    expect(result.data.value).toBeFalsy()
  })

  it('回 500 且 body 有 { error }：使用後端的訊息', async () => {
    stubFetch(() => jsonResponse({ error: '伺服器錯誤' }, 500))
    const result = await mountFetch('')
    expect(result.error.value?.message).toBe('伺服器錯誤')
  })

  it('回 502 且 body 是 HTML：訊息為「API 請求失敗: 502 ...」，不會丟 JSON 解析錯誤', async () => {
    stubFetch(() => jsonResponse('<html>Bad Gateway</html>', 502, 'Bad Gateway'))
    const result = await mountFetch('')
    expect(result.error.value?.message).toBe('API 請求失敗: 502 Bad Gateway')
  })

  it('網路錯誤：error 有值、pending 結束', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const result = await mountFetch('')
    expect(result.error.value?.message).toBe('Failed to fetch')
    expect(result.pending.value).toBe(false)
  })

  it('不帶 credentials（使用 Bearer token，不需要 cookie），帶 Accept 標頭', async () => {
    const fetchMock = stubFetch(() => jsonResponse(makeList()))
    await mountFetch('')
    const init = fetchMock.mock.calls[0]![1]!
    expect(init.method).toBe('GET')
    expect(init.credentials).toBeUndefined()
    expect((init.headers as Record<string, string>).Accept).toBe('application/json')
  })
})

describe('useDataFetch：回傳值與頁碼超出範圍（U-F10、U-F11）', () => {
  it('totalCount、perPage 來自後端回應', async () => {
    stubFetch(() => jsonResponse(makeList({ totalCount: 25, perPage: 10 })))
    const result = await mountFetch('')
    expect(result.totalCount.value).toBe(25)
    expect(result.perPage.value).toBe(10)
  })

  it('尚未載入時 totalCount、perPage 為 null', async () => {
    stubFetch(() => jsonResponse({ error: 'x' }, 500))
    const result = await mountFetch('')
    expect(result.totalCount.value).toBeNull()
    expect(result.perPage.value).toBeNull()
  })

  it('client 端頁碼超出範圍（page=9、25 筆、每頁 10）：導向最後一頁 3，保留其他 query', async () => {
    await setQuery({ page: '9', tag: 'vue' })
    stubFetch(() => jsonResponse(makeList({ dataCard: [], totalCount: 25, perPage: 10, page: 9 })))
    await mountFetch('frontend')
    expect(routerReplace).toHaveBeenCalledWith({ query: { page: '3', tag: 'vue' } })
  })

  it.each([
    ['totalCount 為 0', makeList({ dataCard: [], totalCount: 0 })],
    ['perPage 為 0', makeList({ dataCard: [], totalCount: 25, perPage: 0 })],
    ['列表不是空的', makeList({ totalCount: 25 })],
  ])('不導頁：%s（避免無限導頁）', async (_name, body) => {
    await setQuery({ page: '9' })
    stubFetch(() => jsonResponse(body))
    await mountFetch('')
    expect(routerReplace).not.toHaveBeenCalledWith(expect.objectContaining({ query: expect.anything() }))
  })

  it('頁碼在範圍內且列表為空：不導頁', async () => {
    await setQuery({ page: '3' })
    stubFetch(() => jsonResponse(makeList({ dataCard: [], totalCount: 25, perPage: 10 })))
    await mountFetch('')
    expect(routerReplace).not.toHaveBeenCalledWith(expect.objectContaining({ query: expect.anything() }))
  })
})
