// 建置後的資安檢查（ci.yml 的 Secret scan）：
// 1. .output/（public 與 server）不得出現後端或部署用的密鑰字串
//    VITE_* 會被打包進 client 與 server 的程式碼，任何密鑰都不可放進來
// 2. 程式中使用的 VITE_* 只能是既有的四個（新增時要確認不是密鑰，再更新這裡的清單）
// 用法：npm run build 之後執行 node scripts/check-dist.ts；有問題時 exit 1
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

// 不可出現在建置產物的字串（後端環境變數名稱、金鑰格式）
const FORBIDDEN = [
  'JWT_SECRET',
  'service_role',
  'SUPABASE_',
  'GITHUB_BACKUP_TOKEN',
  'private_key',
  'PRIVATE KEY',
  'CLOUDINARY_API_SECRET',
  'GOOGLE_CLIENT_SECRET',
  'LINE_CHANNEL_ACCESS_TOKEN',
  'MAIL_PASSWORD',
  'VERCEL_AUTOMATION_BYPASS_SECRET',
]

const ALLOWED_VITE_ENV = ['VITE_ENV_MODE', 'VITE_API_BASE_URL', 'VITE_ADMIN_BASE_URL', 'VITE_FRONTEND_BASE_URL']

// 自己寫的程式碼所在的目錄（Nuxt 不使用 src/）
const SOURCE_DIRS = [
  'app.vue',
  'nuxt.config.ts',
  'components',
  'composables',
  'layouts',
  'middleware',
  'pages',
  'plugins',
  'server',
  'stores',
]

// 不掃描的目錄：第三方套件（server 端會複製一份 node_modules）與測試
const SKIP_DIRS = new Set(['node_modules', '__tests__'])

const walk = (path: string, filter: (path: string) => boolean): string[] => {
  if (!existsSync(path)) return []
  if (!statSync(path).isDirectory()) return filter(path) ? [path] : []
  return readdirSync(path).flatMap((name) => (SKIP_DIRS.has(name) ? [] : walk(join(path, name), filter)))
}

const problems: string[] = []

// 1. .output/（client 產物在 public/，SSR 產物在 server/）
const output = join(ROOT, '.output')
if (!existsSync(output)) {
  problems.push('找不到 .output/，請先執行 npm run build')
} else {
  const files = walk(output, () => true)
  for (const file of files) {
    const content = readFileSync(file, 'latin1')
    for (const word of FORBIDDEN) {
      if (content.includes(word)) problems.push(`.output/${relative(output, file)} 含有「${word}」`)
    }
  }
  console.log(`已檢查 .output/ 內 ${files.length} 個檔案（不含 server/node_modules）`)
}

// 2. 程式使用的 VITE_*（型別宣告檔 .d.ts 不算）
const sources = SOURCE_DIRS.flatMap((dir) =>
  walk(join(ROOT, dir), (p) => /\.(ts|vue|js|mjs)$/.test(p) && !p.endsWith('.d.ts')),
)
const used = new Map<string, string[]>()
for (const file of sources) {
  for (const [name] of readFileSync(file, 'utf-8').matchAll(/VITE_[A-Z0-9_]+/g)) {
    used.set(name, [...(used.get(name) ?? []), relative(ROOT, file)])
  }
}
for (const [name, files] of used) {
  if (!ALLOWED_VITE_ENV.includes(name)) {
    problems.push(`${name} 不在允許的 VITE_* 清單中（${[...new Set(files)].join('、')}）`)
  }
}
console.log(`程式使用的 VITE_*：${[...used.keys()].sort().join('、') || '（無）'}`)

if (problems.length) {
  console.error(problems.map((p) => `::error::${p}`).join('\n'))
  process.exit(1)
}
console.log('沒有發現密鑰字串，VITE_* 都在允許清單內')
