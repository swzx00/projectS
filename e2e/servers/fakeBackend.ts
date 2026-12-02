// 假後端：SSR（Nitro server）與瀏覽器都打它，所以必須是真的 HTTP 服務（page.route 攔不到 server 端的請求）。
// 回應格式與狀態碼照後端 CLAUDE.md：錯誤一律 { error }、頁碼超出範圍回 200＋空列表、/admin/preview 只允許草稿。
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { DRAFT_ID, PER_PAGE, VALID_TOKENS, defaultCards } from './data.ts'
import type { FakeCard } from './data.ts'

type Scenario = {
  path: string // pathname 的開頭（例如 /public/dataCard）
  query?: Record<string, string> // 需要符合的 query
  status?: number
  body?: unknown // 物件以 JSON 回應
  rawBody?: string // 字串原樣回應（模擬代理伺服器的 HTML 錯誤頁）
  delayMs?: number
  times?: number // 只套用幾次，沒設定就一直套用
}

type LogEntry = { method: string; path: string; authorization: string | null; origin: string | null }

export const startFakeBackend = (port: number): Server => {
  let cards: FakeCard[] = defaultCards()
  let scenarios: Scenario[] = []
  let log: LogEntry[] = []

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  const send = (req: IncomingMessage, res: ServerResponse, status: number, body: unknown, contentType?: string) => {
    const origin = req.headers.origin
    res.writeHead(status, {
      'Content-Type': contentType ?? (typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json'),
      // CORS：瀏覽器端的 fetch 帶 credentials 與 Authorization
      'Access-Control-Allow-Origin': origin ?? '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      Vary: 'Origin',
    })
    res.end(typeof body === 'string' ? body : JSON.stringify(body))
  }

  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve) => {
      let data = ''
      req.on('data', (chunk) => (data += chunk))
      req.on('end', () => resolve(data))
    })

  const isValidId = (id: string) => /^\d{1,18}$/.test(id)
  const isValidTag = (tag: string) => /^[\p{L}\p{N}\s_-]+$/u.test(tag)

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
    const path = url.pathname
    const method = req.method ?? 'GET'

    if (method === 'OPTIONS') return send(req, res, 204, '')

    // ── 測試控制端點 ──
    if (path === '/__test/health') return send(req, res, 200, { ok: true })
    if (path === '/__test/reset') {
      cards = defaultCards()
      scenarios = []
      log = []
      return send(req, res, 200, { ok: true })
    }
    if (path === '/__test/scenario') {
      scenarios.push(JSON.parse(await readBody(req)) as Scenario)
      return send(req, res, 200, { ok: true })
    }
    if (path === '/__test/log') return send(req, res, 200, log)
    if (path === '/__test/cards') {
      // 讓測試可以替換文章資料（例如沒有任何文章）
      cards = JSON.parse(await readBody(req)) as FakeCard[]
      return send(req, res, 200, { ok: true })
    }

    // 圖片
    const image = path.match(/^\/img\/(\d+)\.svg$/)
    if (image) {
      const hue = (Number(image[1]) * 37) % 360
      return send(
        req,
        res,
        200,
        `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="hsl(${hue} 60% 70%)"/></svg>`,
        'image/svg+xml',
      )
    }

    log.push({
      method,
      path: path + url.search,
      authorization: req.headers.authorization ?? null,
      origin: req.headers.origin ?? null,
    })

    // 情境：延遲、指定狀態碼或內容
    const scenario = scenarios.find(
      (s) =>
        path.startsWith(s.path) &&
        Object.entries(s.query ?? {}).every(([key, value]) => url.searchParams.get(key) === value),
    )
    if (scenario) {
      if (scenario.times !== undefined && --scenario.times <= 0) scenarios = scenarios.filter((s) => s !== scenario)
      if (scenario.delayMs) await sleep(scenario.delayMs)
      if (scenario.status !== undefined || scenario.rawBody !== undefined || scenario.body !== undefined) {
        const status = scenario.status ?? 200
        if (scenario.rawBody !== undefined) return send(req, res, status, scenario.rawBody, 'text/html; charset=utf-8')
        return send(req, res, status, scenario.body ?? { error: '假後端情境錯誤' })
      }
    }

    // ── /public/dataCard（列表） ──
    if (method === 'GET' && path === '/public/dataCard') {
      const pageText = url.searchParams.get('page') ?? '1'
      if (!/^[1-9]\d*$/.test(pageText)) return send(req, res, 400, { error: '無效的 page' })
      const page = Number(pageText)

      const tagParam = url.searchParams.getAll('tag')
      const tags = tagParam.flatMap((value) => value.split(',')).filter((value) => value !== '')
      if (tags.some((tag) => !isValidTag(tag))) return send(req, res, 400, { error: '無效的 tag' })

      const list = cards
        .filter((card) => card.status === 1)
        .filter((card) => tags.length === 0 || card.tag.some((tag) => tags.includes(tag)))
        .sort((a, b) => b.id - a.id)
      const start = (page - 1) * PER_PAGE
      // 頁碼超出範圍：200＋空列表＋實際的 totalCount
      return send(req, res, 200, {
        totalCount: list.length,
        page,
        perPage: PER_PAGE,
        dataCard: list.slice(start, start + PER_PAGE),
      })
    }

    // ── /public/dataCard/:id（單篇，只有已上線） ──
    const single = path.match(/^\/public\/dataCard\/([^/]+)$/)
    if (method === 'GET' && single) {
      const id = decodeURIComponent(single[1]!)
      if (!isValidId(id)) return send(req, res, 400, { error: '無效的 ID' })
      const card = cards.find((c) => c.id === Number(id) && c.status === 1)
      if (!card) return send(req, res, 404, { error: '找不到文章' })
      return send(req, res, 200, { totalCount: 1, page: 1, perPage: 1, dataCard: card })
    }

    // ── /admin/preview/:id（Bearer JWT；只允許草稿） ──
    const preview = path.match(/^\/admin\/preview\/([^/]+)$/)
    if (method === 'GET' && preview) {
      const token = (req.headers.authorization ?? '').replace(/^Bearer /, '')
      if (!VALID_TOKENS.includes(token)) return send(req, res, 401, { error: 'token 已過期或無效' })
      const id = decodeURIComponent(preview[1]!)
      if (!isValidId(id)) return send(req, res, 400, { error: '無效的 ID' })
      const card = cards.find((c) => c.id === Number(id))
      if (!card) return send(req, res, 404, { error: '找不到文章' })
      if (card.status !== 0) return send(req, res, 403, { error: '文章已上線，無法預覽' })
      return send(req, res, 200, { totalCount: 1, page: 1, perPage: 1, dataCard: card })
    }

    // ── /auth/verify ──
    if (method === 'POST' && path === '/auth/verify') {
      const { token } = JSON.parse((await readBody(req)) || '{}') as { token?: string }
      if (token && VALID_TOKENS.includes(token)) return send(req, res, 200, { valid: true })
      return send(req, res, 401, { error: 'token 已過期或無效' })
    }

    return send(req, res, 404, { error: '找不到路徑' })
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => send(req, res, 500, { error: String(error) }))
  })
  server.listen(port, '127.0.0.1')
  return server
}

export { DRAFT_ID }
