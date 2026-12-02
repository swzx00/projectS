// 假後台：只負責「用 window.open 開前台預覽，收到 ready 後回傳 token」，用來驗證 postMessage 交握。
// 同一份頁面在不同 port 啟動就是不同 origin：4020 是真的後台、4030 是惡意網站。
import { createServer } from 'node:http'
import type { Server } from 'node:http'

const page = `<!doctype html>
<html lang="zh-Hant-TW">
  <head><meta charset="utf-8" /><title>fake admin</title></head>
  <body>
    <button id="open">open preview</button>
    <button id="logout">send logout</button>
    <button id="push-token">push token</button>
    <script>
      const params = new URLSearchParams(location.search)
      const front = params.get('front') || 'http://127.0.0.1:3100'
      const id = params.get('id') || '251201000000'
      let token = params.get('token') || 'e2e-valid-token'
      const auto = params.get('auto') !== '0' // 收到 ready 就自動回傳 token
      let win = null
      window.__messages = []
      window.setToken = (value) => { token = value }
      window.sendToken = (value) => win && win.postMessage({ token: value }, front)
      window.sendRaw = (data) => win && win.postMessage(data, front)

      document.getElementById('open').onclick = () => { win = window.open(front + '/preview/' + id, '_blank') }
      document.getElementById('logout').onclick = () => win && win.postMessage({ type: 'logout' }, front)
      // 惡意網站會不管有沒有收到 ready，直接把 token 推給前台（targetOrigin 用 *）
      document.getElementById('push-token').onclick = () => win && win.postMessage({ token }, '*')

      window.addEventListener('message', (event) => {
        window.__messages.push({ data: event.data, origin: event.origin })
        if (auto && event.origin === front && event.source === win && event.data && event.data.type === 'ready') {
          event.source.postMessage({ token }, front)
        }
      })
    </script>
  </body>
</html>`

export const startFakeAdmin = (port: number): Server => {
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(page)
  })
  server.listen(port, '127.0.0.1')
  return server
}
