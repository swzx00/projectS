import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CardDefault from '../../components/Card/CardDefault.vue'
import CardDesign from '../../components/Card/CardDesign.vue'
import CardFrontend from '../../components/Card/CardFrontend.vue'

const props = (overrides: Record<string, unknown> = {}) => ({
  cardId: 251201123045,
  title: '測試文章',
  tags: ['vue', 'nuxt'],
  content: '內容摘要',
  images: ['https://res.cloudinary.com/demo/image/upload/a.webp'],
  date: '2025-12-01',
  demo: '',
  ...overrides,
})

afterEach(() => {
  useHoverStore().setHoveredCard(null)
  vi.restoreAllMocks()
})

describe.each([
  ['CardDefault', CardDefault, ''],
  ['CardFrontend', CardFrontend, '?from=frontend'],
  ['CardDesign', CardDesign, '?from=design'],
])('%s（C-2）', (_name, Card, suffix) => {
  it('顯示標題、日期，圖片的 alt 為標題', async () => {
    const wrapper = await mountSuspended(Card, { props: props() })
    expect(wrapper.text()).toContain('測試文章')
    expect(wrapper.text()).toContain('2025-12-01')
    expect(wrapper.find('img').attributes('alt')).toBe('測試文章')
  })

  it('連結指向 /portfolio/<id>', async () => {
    const wrapper = await mountSuspended(Card, { props: props() })
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toContain(`/portfolio/251201123045${suffix}`)
  })

  it('沒有 demo 時不顯示 Demo 連結（design 卡片不顯示 Demo）', async () => {
    const wrapper = await mountSuspended(Card, { props: props({ demo: '' }) })
    expect(wrapper.text()).not.toContain('<Demo>')
  })

  it('標題含 HTML 時以文字顯示，不會變成元素（SEC-7）', async () => {
    const wrapper = await mountSuspended(Card, {
      props: props({ title: '<img src=x onerror=alert(1)>', content: '<script>alert(1)</script>' }),
    })
    expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>')
    expect(wrapper.find('img[src="x"]').exists()).toBe(false)
    expect(wrapper.find('script').exists()).toBe(false)
  })
})

describe('Demo 連結（C-2）', () => {
  it.each([
    ['CardDefault', CardDefault],
    ['CardFrontend', CardFrontend],
  ])('%s：有 demo 時顯示 Demo 連結，且開新分頁', async (_name, Card) => {
    const wrapper = await mountSuspended(Card, { props: props({ demo: 'https://example.com/demo' }) })
    const demo = wrapper.findAll('a').find((a) => a.attributes('href') === 'https://example.com/demo')
    expect(demo).toBeDefined()
    expect(demo!.attributes('target')).toBe('_blank')
  })

  // F-2：demo 只接受 http(s)，其他協定（javascript:、data: 等）不顯示 Demo 連結
  it.each([
    ['CardDefault', CardDefault, 'javascript:alert(1)'],
    ['CardFrontend', CardFrontend, 'javascript:alert(1)'],
    ['CardFrontend', CardFrontend, 'data:text/html,<script>alert(1)</script>'],
    ['CardFrontend', CardFrontend, '/portfolio/1'],
  ])('%s：demo 為 %s 時不顯示 Demo 連結', async (_name, Card, demo) => {
    const wrapper = await mountSuspended(Card, { props: props({ demo }) })
    expect(wrapper.text()).not.toContain('<Demo>')
    expect(wrapper.html()).not.toContain(demo)
  })

  it.each([
    ['CardDefault', CardDefault],
    ['CardFrontend', CardFrontend],
  ])('%s：外部連結帶 rel="noopener noreferrer"', async (_name, Card) => {
    const wrapper = await mountSuspended(Card, { props: props({ demo: 'https://example.com/demo' }) })
    const demo = wrapper.findAll('a').find((a) => a.attributes('href') === 'https://example.com/demo')
    expect(demo!.attributes('rel')).toBe('noopener noreferrer')
  })
})

describe('CardFrontend、CardDefault 的 tag 顯示', () => {
  it('CardDefault 依 tag 顯示 #tag 與圖示標題', async () => {
    const wrapper = await mountSuspended(CardDefault, { props: props({ tags: ['vue', 'banner'] }) })
    expect(wrapper.text()).toContain('#vue')
    expect(wrapper.text()).toContain('#banner')
  })
})

describe('CardDesign（C-3）', () => {
  it('滑鼠移入把卡片寫入 hoverStore，移出清除', async () => {
    const wrapper = await mountSuspended(CardDesign, { props: props() })
    const hover = useHoverStore()
    await wrapper.trigger('mouseenter')
    expect(hover.hoveredCard).toMatchObject({ id: 251201123045, title: '測試文章' })
    expect(hover.hoveredCard?.images).toEqual(props().images)
    await wrapper.trigger('mouseleave')
    expect(hover.hoveredCard).toBeNull()
  })

  it('去除重複 tag；只顯示有對應名稱的 tag', async () => {
    const wrapper = await mountSuspended(CardDesign, { props: props({ tags: ['web', 'web', 'vue', 'banner'] }) })
    const text = wrapper.text()
    expect(text.match(/web/g)).toHaveLength(1)
    expect(text).toContain('banner')
    expect(text).not.toContain('vue') // design 類型沒有 vue 的名稱，不顯示
  })

  it('?tag= 指定的 tag 排在最前面', async () => {
    const wrapper = await mountSuspended(CardDesign, {
      props: props({ tags: ['web', 'banner'] }),
      route: { path: '/test-path', query: { tag: 'banner' } },
    })
    const text = wrapper.text()
    expect(text.indexOf('banner')).toBeLessThan(text.indexOf('web'))
  })
})
