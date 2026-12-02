import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ArticlePage from '../../pages/portfolio/[id].vue'
import { API, calledUrl, jsonResponse, makeCard, stubFetch } from '../helpers'

const ID = '251201123045'
const body = (card: unknown = makeCard()) => ({ totalCount: 1, page: 1, perPage: 1, dataCard: card })

let push: ReturnType<typeof vi.spyOn>
const mounted: { unmount: () => void }[] = []

const mountPage = async (id = ID) => {
  const wrapper = await mountSuspended(ArticlePage, { route: `/portfolio/${id}` })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  clearNuxtData()
  push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  mounted.splice(0).forEach((w) => w.unmount())
  await flushPromises()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('/portfolio/[id]（F-4 SSR 與 SEO）', () => {
  it('顯示文章，並以 useHead 設定 title、description、og', async () => {
    const fetchMock = stubFetch(() => jsonResponse(body(makeCard({ title: '測試文章', content: '第一行\n第二行' }))))
    const wrapper = await mountPage()
    expect(calledUrl(fetchMock)).toBe(`${API}/public/dataCard/${ID}`)
    expect(wrapper.find('h1').text()).toBe('測試文章')
    expect(push).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(document.title).toBe('測試文章 | 林家丞 作品集'))
    const meta = (selector: string) => document.head.querySelector(selector)?.getAttribute('content')
    expect(meta('meta[name="description"]')).toBe('第一行 第二行')
    expect(meta('meta[property="og:title"]')).toBe('測試文章 | 林家丞 作品集')
    expect(meta('meta[property="og:description"]')).toBe('第一行 第二行')
  })

  it.each([
    ['後端 400', () => jsonResponse({ error: '無效的 ID' }, 400)],
    ['後端 404', () => jsonResponse({ error: '找不到文章' }, 404)],
    ['dataCard 為 null', () => jsonResponse(body(null))],
  ])('%s：導向 /error404', async (_name, response) => {
    stubFetch(response)
    const wrapper = await mountPage()
    expect(push).toHaveBeenCalledWith('/error404')
    expect(wrapper.find('h1').exists()).toBe(false)
  })

  it('不合法的 ID：導向 /error404，不呼叫後端', async () => {
    const fetchMock = stubFetch(() => jsonResponse(body()))
    await mountPage('..%2Fadmin')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/error404')
  })

  it('後端 500：留在原頁顯示錯誤訊息', async () => {
    stubFetch(() => jsonResponse({ error: '暫時錯誤' }, 500))
    const wrapper = await mountPage()
    expect(push).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('載入資料時出現錯誤')
    expect(wrapper.text()).toContain('暫時錯誤')
    expect(wrapper.find('h1').exists()).toBe(false)
  })
})
