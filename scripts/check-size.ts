// 建置產物大小提示（ci.yml 的 Asset size，只警告不擋）：
// 列出 .output/public 超過 1 MB 的檔案，以及 client JS 的總量，輸出成 Markdown 給 Job Summary
// 用法：npm run build 之後執行 node scripts/check-size.ts
import { readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const PUBLIC_DIR = fileURLToPath(new URL('../.output/public', import.meta.url))
const LARGE_FILE_BYTES = 1024 * 1024

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const format = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`

if (!existsSync(PUBLIC_DIR)) {
  console.log('找不到 .output/public，請先執行 npm run build')
  process.exit(0)
}

const files = walk(PUBLIC_DIR).map((path) => ({ path: relative(PUBLIC_DIR, path), size: statSync(path).size }))
const large = files.filter((f) => f.size > LARGE_FILE_BYTES).sort((a, b) => b.size - a.size)
const jsTotal = files.filter((f) => f.path.endsWith('.js')).reduce((sum, f) => sum + f.size, 0)

console.log('')
console.log('### 建置產物大小（只提示，不擋 CI）')
console.log('')
console.log(`- client JS 總量：${format(jsTotal)}`)
if (large.length) {
  console.log(`- ⚠️ 超過 1 MB 的檔案 ${large.length} 個（手機載入較慢，可考慮壓縮或縮小尺寸）：`)
  console.log('')
  console.log('| 檔案 | 大小 |')
  console.log('| ---- | ---- |')
  for (const f of large) console.log(`| \`${f.path}\` | ${format(f.size)} |`)
} else {
  console.log('- ✅ 沒有超過 1 MB 的檔案')
}
