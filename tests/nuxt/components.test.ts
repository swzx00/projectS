import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PaginationDefault from '../../components/Pagination/PaginationDefault.vue'
import PaginationDesign from '../../components/Pagination/PaginationDesign.vue'
import PaginationFrontend from '../../components/Pagination/PaginationFrontend.vue'
import PortfolioDetail from '../../components/Portfolio/PortfolioDetail.vue'
import BreadCrumb from '../../components/BreadCrumb/BreadCrumb.vue'
import AppLoading from '../../components/AppLoading.vue'
import FooterDefault from '../../components/Footer/FooterDefault.vue'
import { makeCard } from '../helpers'

afterEach(() => {
  useLoadingStore().hideLoading()
  vi.restoreAllMocks()
})

describe.each([
  ['PaginationDefault', PaginationDefault],
  ['PaginationFrontend', PaginationFrontend],
  ['PaginationDesign', PaginationDesign],
])('%s（C-1）', (_name, Pagination) => {
  const mountPagination = (totalCount: number | null, currentPage: number, perPage: number | null = 10) =>
    mountSuspended(Pagination, { props: { totalCount, perPage, currentPage } })

  const button = (wrapper: Awaited<ReturnType<typeof mountPagination>>, title: string) =>
    wrapper.find(`button[title="${title}"]`)

  it('第 1 頁：第一頁、前一頁停用，目前頁碼停用', async () => {
    const wrapper = await mountPagination(100, 1)
    expect(button(wrapper, '第一頁').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '前一頁').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '第1頁').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '下一頁').attributes('disabled')).toBeUndefined()
    expect(button(wrapper, '最後一頁').attributes('disabled')).toBeUndefined()
  })

  it('最後一頁：下一頁、最後一頁停用', async () => {
    const wrapper = await mountPagination(100, 10)
    expect(button(wrapper, '下一頁').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '最後一頁').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '第一頁').attributes('disabled')).toBeUndefined()
  })

  it('最多顯示 5 個頁碼', async () => {
    const wrapper = await mountPagination(100, 5)
    const pages = wrapper.findAll('button').filter((b) => /^第\d+頁$/.test(b.attributes('title') ?? ''))
    expect(pages.map((b) => b.text())).toEqual(['3', '4', '5', '6', '7'])
  })

  it('點頁碼：以 router.push 更新 ?page=，保留其他 query', async () => {
    await useRouter().push({ path: '/test-path', query: { tag: 'vue' } })
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
    const wrapper = await mountSuspended(Pagination, {
      props: { totalCount: 100, perPage: 10, currentPage: 1 },
      route: { path: '/test-path', query: { tag: 'vue' } },
    })
    await button(wrapper, '第3頁').trigger('click')
    expect(push).toHaveBeenCalledWith({ query: { tag: 'vue', page: '3' } })
  })

  it('下一頁、最後一頁按鈕', async () => {
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as never)
    const wrapper = await mountPagination(100, 4)
    await button(wrapper, '下一頁').trigger('click')
    expect(push).toHaveBeenLastCalledWith({ query: { page: '5' } })
    await button(wrapper, '最後一頁').trigger('click')
    expect(push).toHaveBeenLastCalledWith({ query: { page: '10' } })
  })

  it('只有 1 頁：不顯示頁碼列', async () => {
    const wrapper = await mountPagination(5, 1)
    const pages = wrapper.findAll('button').filter((b) => /^第\d+頁$/.test(b.attributes('title') ?? ''))
    expect(pages).toHaveLength(0)
  })

  it('總頁數 0（資料還沒載入）：不丟錯', async () => {
    const wrapper = await mountPagination(null, 1, null)
    expect(wrapper.exists()).toBe(true)
  })

  it('「更多」只在總頁數超過 5 且離結尾還有 3 頁以上時出現', async () => {
    expect(button(await mountPagination(100, 1), '更多').exists()).toBe(true)
    expect(button(await mountPagination(100, 9), '更多').exists()).toBe(false)
    expect(button(await mountPagination(30, 1), '更多').exists()).toBe(false)
  })
})

describe('PortfolioDetail（C-4）', () => {
  const mountDetail = (item: unknown, extra: Record<string, unknown> = {}) =>
    mountSuspended(PortfolioDetail, { props: { item, dataLoaded: true, pending: false, error: null, ...extra } })

  it('顯示標題、日期、tag、所有圖片', async () => {
    const wrapper = await mountDetail(makeCard({ images: ['a.webp', 'b.webp'] }))
    expect(wrapper.find('h1').text()).toBe('測試文章')
    expect(wrapper.text()).toContain('2025-12-01')
    expect(wrapper.text()).toContain('#vue')
    expect(wrapper.findAll('img').map((img) => img.attributes('src'))).toEqual(['a.webp', 'b.webp'])
  })

  it('內容依換行分成多段', async () => {
    const wrapper = await mountDetail(makeCard({ content: '第一行\n第二行\n第三行' }))
    expect(wrapper.findAll('article p').map((p) => p.text())).toEqual(['第一行', '第二行', '第三行'])
  })

  it('內容與標題含 HTML：以文字顯示，不會變成元素（SEC-7、E-D5）', async () => {
    const wrapper = await mountDetail(
      makeCard({
        title: '<b>粗體</b>',
        content: '<img src=x onerror=alert(1)>\n</script><script>window.__xss=1</script>',
      }),
    )
    expect(wrapper.find('h1 b').exists()).toBe(false)
    expect(wrapper.find('h1').text()).toBe('<b>粗體</b>')
    expect(wrapper.find('article img').exists()).toBe(false)
    expect(wrapper.find('article script').exists()).toBe(false)
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
  })

  it('尚未載入或沒有資料：不顯示內容', async () => {
    expect((await mountDetail(null)).find('h1').exists()).toBe(false)
    expect((await mountDetail(makeCard(), { dataLoaded: false })).find('h1').exists()).toBe(false)
  })

  // F-3：content 在型別上是選填，沒有內容時照常顯示文章（內文為空），不可丟錯
  it.each([
    ['undefined', undefined],
    ['null', null],
  ])('content 為 %s：照常顯示標題，內文為空', async (_name, content) => {
    const wrapper = await mountDetail(makeCard({ content }))
    expect(wrapper.find('h1').text()).toBe('測試文章')
    expect(wrapper.findAll('article p').map((p) => p.text())).toEqual([''])
  })

  it('有 demo 時顯示 <Demo> 連結，帶 rel="noopener noreferrer"', async () => {
    const wrapper = await mountDetail(makeCard({ demo: 'https://example.com/demo' }))
    const demo = wrapper.findAll('a').find((a) => a.attributes('href') === 'https://example.com/demo')
    expect(demo).toBeDefined()
    expect(demo!.attributes('rel')).toBe('noopener noreferrer')
  })

  // F-2：demo 只接受 http(s)
  it('demo 為 javascript: 時不顯示 <Demo> 連結', async () => {
    const wrapper = await mountDetail(makeCard({ demo: 'javascript:alert(1)' }))
    expect(wrapper.text()).not.toContain('<Demo>')
    expect(wrapper.html()).not.toContain('javascript:')
  })
})

describe('BreadCrumb（C-5）', () => {
  const mountCrumb = (status: number, route = { path: '/portfolio/1', query: {} as Record<string, string> }) =>
    mountSuspended(BreadCrumb, { props: { cardId: 1, title: '標題', status }, route })

  it('一般文章：Home / Portfolio / 標題，連結正確', async () => {
    const wrapper = await mountCrumb(1)
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['/', '/portfolio', '/portfolio/1'])
    expect(wrapper.text()).not.toContain('(預覽)')
  })

  it('草稿（status 不是 1）：顯示 (預覽)', async () => {
    expect((await mountCrumb(0)).text()).toContain('(預覽)')
  })

  it('預覽頁：連結都改成 #，不會離開預覽', async () => {
    const wrapper = await mountCrumb(0, { path: '/preview/1', query: {} })
    expect(wrapper.findAll('a').every((a) => a.attributes('href') === '#')).toBe(true)
  })

  it.each([
    ['frontend', 'Frontend', '/portfolio/frontend'],
    ['design', 'Design', '/portfolio/design'],
  ])('?from=%s：多一層 %s', async (from, label, href) => {
    const wrapper = await mountCrumb(1, { path: '/portfolio/1', query: { from } })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.findAll('a').map((a) => a.attributes('href'))).toContain(href)
  })

  it('?from= 是未知的值：不多出一層', async () => {
    const wrapper = await mountCrumb(1, { path: '/portfolio/1', query: { from: 'evil' } })
    expect(wrapper.findAll('a')).toHaveLength(3)
  })
})

describe('AppLoading（C-6）', () => {
  it('isLoading 為 true 才顯示', async () => {
    const wrapper = await mountSuspended(AppLoading)
    // mountSuspended 的換頁會觸發 loading middleware，先手動關閉
    useLoadingStore().hideLoading()
    await nextTick()
    expect(wrapper.find('svg').exists()).toBe(false)
    useLoadingStore().showLoading()
    await nextTick()
    expect(wrapper.find('svg').exists()).toBe(true)
    useLoadingStore().hideLoading()
    await nextTick()
    expect(wrapper.find('svg').exists()).toBe(false)
  })
})

describe('FooterDefault（C-7）', () => {
  afterEach(() => {
    clearNuxtState('footer-year')
  })

  it('沒有 SSR 的值時顯示今年', async () => {
    const wrapper = await mountSuspended(FooterDefault)
    expect(wrapper.text()).toContain(`@ ${new Date().getFullYear()}`)
  })

  it('沿用 SSR 傳來的年份，不在 client 重新計算（避免跨年 hydration mismatch）', async () => {
    useState('footer-year', () => 2099)
    const wrapper = await mountSuspended(FooterDefault)
    expect(wrapper.text()).toContain('@ 2099')
  })
})
