import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PreviewPage from '../../pages/preview/[id].vue'
import { ADMIN, FAKE_TOKEN, calledUrl, jsonResponse, makeCard, stubFetch } from '../helpers'

const ID = '251201123045'
const SESSION_KEY = 'google_id_token'

const draft = () => ({ totalCount: 1, page: 1, perPage: 10, dataCard: makeCard({ id: Number(ID), status: 0 }) })

let opener: { postMessage: ReturnType<typeof vi.fn> } | null
let push: ReturnType<typeof vi.spyOn>

// 模擬後台視窗送來的 postMessage（origin 與 source 可個別指定）
const sendMessage = async (data: unknown, { origin = ADMIN, source = opener as unknown } = {}) => {
  const event = new MessageEvent('message', { data, origin })
  Object.defineProperty(event, 'source', { value: source })
  window.dispatchEvent(event)
  await flushPromises()
}

const setOpener = (value: typeof opener) => {
  opener = value
  Object.defineProperty(window, 'opener', { value, configurable: true, writable: true })
}

// 每個測試掛載的頁面都要卸載，否則前一個測試的 message 監聽還在，會一起處理後面的訊息
const mounted: { unmount: () => void }[] = []

const mountPage = async (id = ID) => {
  const wrapper = await mountSuspended(PreviewPage, { route: `/preview/${id}` })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

// 時間：只假造 setTimeout 與 Date（等待 token 的 6 秒、導頁的 3 秒），其他維持真實
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true })
  sessionStorage.clear()
  useAuthStore().removeToken()
  setOpener({ postMessage: vi.fn() })
  push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  sessionStorage.clear()
  useAuthStore().removeToken()
  setOpener(null)
})

describe('預覽頁：postMessage 交握（C-7a～C-7f）', () => {
  it('C-7a 開啟時對後台送出 { type: ready }，targetOrigin 為後台網址', async () => {
    stubFetch(() => jsonResponse(draft()))
    await mountPage()
    expect(opener!.postMessage).toHaveBeenCalledWith({ type: 'ready' }, ADMIN)
  })

  it('C-7b origin 不對或 source 不是 opener：忽略', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN }, { origin: 'http://evil.test' })
    await sendMessage({ token: FAKE_TOKEN }, { source: {} })
    await sendMessage({ token: FAKE_TOKEN }, { source: null })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(useAuthStore().idToken).toBe('')
  })

  it.each([
    ['空字串', ''],
    ['數字', 123],
    ['物件', { a: 1 }],
    ['null', null],
    ['陣列', ['x']],
    ['true', true],
  ])('C-7c token 是%s：忽略，不寫入 store', async (_name, token) => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage({ token })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(useAuthStore().idToken).toBe('')
  })

  it('C-7c 訊息本身不是物件（字串、null）：不丟錯', async () => {
    stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage('hello')
    await sendMessage(null)
    expect(useAuthStore().idToken).toBe('')
  })

  it('C-7d 收到 token：寫入 store、只發出一次請求，帶 Bearer', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(calledUrl(fetchMock)).toContain(`/admin/preview/${ID}`)
    expect((fetchMock.mock.calls[0]![1]!.headers as Record<string, string>).Authorization).toBe(`Bearer ${FAKE_TOKEN}`)
    expect(wrapper.text()).toContain('測試文章')
    expect(wrapper.text()).toContain('(預覽)')
  })

  it('C-7e 第二個 token（未登出前）：忽略', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    await sendMessage({ token: 'second.token.value' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('C-7f 登出：移除 token、顯示訊息，3 秒後導向 /error404；登出後再收到 token 可以套用', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    await sendMessage({ type: 'logout' })
    expect(useAuthStore().idToken).toBe('')
    expect(wrapper.text()).toContain('已從後台登出')
    // 假計時器會隨真實時間前進（shouldAdvanceTime），所以邊界留一些空間
    await advance(2500)
    expect(push).not.toHaveBeenCalledWith('/error404')
    await advance(600)
    expect(push).toHaveBeenCalledWith('/error404')

    await sendMessage({ token: 'new.token.value' })
    expect(useAuthStore().idToken).toBe('new.token.value')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('登出訊息的 origin 不對：忽略', async () => {
    stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    await sendMessage({ type: 'logout' }, { origin: 'http://evil.test' })
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('沒有 opener（直接開網址）：不送 ready，也不丟錯', async () => {
    setOpener(null)
    stubFetch(() => jsonResponse(draft()))
    await expect(mountPage()).resolves.toBeDefined()
  })
})

describe('預覽頁：token 的來源與等待（C-7g～C-7i）', () => {
  it('C-7g 沒有 opener、sessionStorage 也沒有 token：6 秒後顯示未授權，再 3 秒導向 /error404', async () => {
    setOpener(null)
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage()
    await advance(5000)
    expect(wrapper.text()).not.toContain('未授權預覽')
    await advance(1200)
    expect(wrapper.text()).toContain('未授權預覽')
    await advance(3000)
    expect(push).toHaveBeenCalledWith('/error404')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('C-7h sessionStorage 有 token（重新整理）：直接用它請求', async () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ idToken: 'stored.token.value' }))
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await advance(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((fetchMock.mock.calls[0]![1]!.headers as Record<string, string>).Authorization).toBe(
      'Bearer stored.token.value',
    )
  })

  it('C-7i sessionStorage 內容是壞掉的 JSON：不中斷，視為沒有 token', async () => {
    sessionStorage.setItem(SESSION_KEY, '{not json')
    setOpener(null)
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage()
    await advance(6100)
    expect(wrapper.text()).toContain('未授權預覽')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('等待期間後台才送來 token：由 handleMessage 載入，不重複請求', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await advance(300)
    await sendMessage({ token: FAKE_TOKEN })
    await advance(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('預覽頁：回應處理（C-7j～C-7l）', () => {
  it('C-7j 回 403（文章已上線）：導向 /portfolio/<id>，不是 /error404', async () => {
    stubFetch(() => jsonResponse({ error: '已上線' }, 403))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    expect(push).toHaveBeenCalledWith(`/portfolio/${ID}`)
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('回 401：移除 token、顯示錯誤，3 秒後導向 /error404', async () => {
    stubFetch(() => jsonResponse({ error: 'token 已過期' }, 401))
    const wrapper = await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    expect(useAuthStore().idToken).toBe('')
    expect(wrapper.text()).toContain('token 已過期')
    await advance(3000)
    expect(push).toHaveBeenCalledWith('/error404')
  })

  it('回 404、500：顯示錯誤並導向 /error404，token 保留', async () => {
    stubFetch(() => jsonResponse({ error: '找不到' }, 404))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    await advance(3000)
    expect(push).toHaveBeenCalledWith('/error404')
    expect(useAuthStore().idToken).toBe(FAKE_TOKEN)
  })

  it('C-7k 舊 token 失敗後（已排程導頁），後台送來新 token 並成功：取消導頁、清除錯誤、顯示文章', async () => {
    let call = 0
    stubFetch(() => (++call === 1 ? jsonResponse({ error: 'token 已過期' }, 401) : jsonResponse(draft())))
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ idToken: 'old.token.value' }))
    const wrapper = await mountPage()
    await advance(200)
    expect(wrapper.text()).toContain('token 已過期')

    await sendMessage({ token: 'new.token.value' })
    expect(wrapper.text()).not.toContain('token 已過期')
    expect(wrapper.text()).toContain('測試文章')
    await advance(5000)
    expect(push).not.toHaveBeenCalledWith('/error404')
  })

  it('C-7l 舊請求比新請求晚回來：舊結果被丟棄', async () => {
    const resolvers: ((r: Response) => void)[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => resolvers.push(resolve))),
    )
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ idToken: 'old.token.value' }))
    const wrapper = await mountPage()
    await advance(200) // 以 sessionStorage 的舊 token 發出第一個請求（尚未回應）
    await sendMessage({ token: 'new.token.value' }) // 後台送來新 token，發出第二個請求
    expect(resolvers).toHaveLength(2)

    resolvers[1]!(jsonResponse({ totalCount: 1, page: 1, perPage: 10, dataCard: makeCard({ title: '新結果' }) }))
    await flushPromises()
    expect(wrapper.text()).toContain('新結果')

    resolvers[0]!(jsonResponse({ error: '舊 token 過期' }, 401))
    await flushPromises()
    expect(wrapper.text()).toContain('新結果')
    expect(wrapper.text()).not.toContain('舊 token 過期')
    expect(useAuthStore().idToken).toBe('new.token.value') // 只移除該次請求使用的 token，新 token 不受影響
  })
})

describe('預覽頁：其他', () => {
  it('C-10 /preview/abc（不合法 ID）：不送出請求，顯示錯誤', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage('abc')
    await sendMessage({ token: FAKE_TOKEN })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('無效的 ID')
  })

  it('離開頁面後不再處理訊息（移除監聽）', async () => {
    const fetchMock = stubFetch(() => jsonResponse(draft()))
    const wrapper = await mountPage()
    wrapper.unmount()
    await sendMessage({ token: FAKE_TOKEN })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('離開頁面時取消排程中的導頁', async () => {
    stubFetch(() => jsonResponse({ error: 'x' }, 500))
    const wrapper = await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    wrapper.unmount()
    await advance(5000)
    expect(push).not.toHaveBeenCalledWith('/error404')
  })

  it('E-P8 token 只存在 sessionStorage，localStorage 沒有任何東西', async () => {
    stubFetch(() => jsonResponse(draft()))
    await mountPage()
    await sendMessage({ token: FAKE_TOKEN })
    await nextTick()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.getItem(SESSION_KEY)).toContain(FAKE_TOKEN)
  })
})
