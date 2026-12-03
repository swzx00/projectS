// Vercel 執行環境的冒煙檢查（ci.yml 的 Vercel function）：
// Vercel 的 Node.js 執行環境不支援 require() 載入 ES Module，但本機與 CI 的 Node 24 預設支援，
// 一般的 build 與 E2E 測不出來（例如 pinia 的 CJS 版本 require 只剩 ESM 的 vue，部署後每頁 500）。
// 這裡載入 NITRO_PRESET=vercel 建置出的 function，對幾個不需要後端的頁面發請求，確認都回 200。
// 用法：NITRO_PRESET=vercel npm run build 之後執行
//   NODE_ENV=production node --no-experimental-require-module scripts/check-vercel.ts
// 有問題時 exit 1
import { existsSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FUNCTION_ENTRY = join(ROOT, '.vercel', 'output', 'functions', '__fallback.func', 'index.mjs')

// 不需要後端 API 的頁面（列表、文章頁會連後端，CI 沒有後端）
const PATHS = ['/', '/about']

type Handler = (req: IncomingMessage, res: ServerResponse) => unknown

const problems: string[] = []

const FLAG = '--no-experimental-require-module'
if (!process.execArgv.includes(FLAG) && !(process.env.NODE_OPTIONS ?? '').includes(FLAG)) {
  problems.push('請以 node --no-experimental-require-module 執行，否則測不出 Vercel 上 require(ESM) 的錯誤')
}

if (!existsSync(FUNCTION_ENTRY)) {
  problems.push('找不到 .vercel/output/functions/__fallback.func/index.mjs，請先執行 NITRO_PRESET=vercel npm run build')
}

if (!problems.length) {
  // nitro 處理請求失敗時只回 500，原因印在 console.error；收集起來放進錯誤訊息
  const errors: string[] = []
  const originalError = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(' '))
    originalError(...args)
  }

  const handler = (await import(pathToFileURL(FUNCTION_ENTRY).href)).default as Handler
  const server = createServer((req, res) => {
    Promise.resolve(handler(req, res)).catch((error: unknown) => {
      errors.push(String(error))
      res.statusCode = 500
      res.end()
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  for (const path of PATHS) {
    errors.length = 0
    const res = await fetch(`http://127.0.0.1:${port}${path}`)
    await res.arrayBuffer()
    if (res.status === 200) {
      console.log(`GET ${path}：200`)
    } else {
      const reason = [...new Set(errors)].join(' / ').slice(0, 500)
      problems.push(`GET ${path}：預期 200，實際 ${res.status}${reason ? `（${reason}）` : ''}`)
    }
  }
  console.error = originalError
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
}

if (problems.length) {
  console.error(problems.map((p) => `::error::${p}`).join('\n'))
  process.exit(1)
}
console.log('Vercel function 可正常處理請求')
