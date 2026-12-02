import { describe, expect, it } from 'vitest'
import { isSafeExternalUrl } from '../../composables/safeUrl'

describe('isSafeExternalUrl（F-2 外部連結協定）', () => {
  it.each([
    'http://example.com',
    'https://example.com/demo?a=1#b',
    'HTTPS://EXAMPLE.COM',
    'Http://example.com',
    'https://localhost:3000',
  ])('合法：%s', (url) => {
    expect(isSafeExternalUrl(url)).toBe(true)
  })

  it.each([
    ['javascript:', 'javascript:alert(1)'],
    ['大寫 JavaScript:', 'JavaScript:alert(1)'],
    ['javascript: 夾帶 //', 'javascript://example.com/%0aalert(1)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['vbscript:', 'vbscript:msgbox(1)'],
    ['ftp:', 'ftp://example.com'],
    ['協定相對網址', '//example.com'],
    ['站內路徑', '/portfolio/1'],
    ['沒有協定', 'example.com'],
    ['只有協定', 'https://'],
    ['空字串', ''],
    ['只有空白', '   '],
    ['前面有空白', ' https://example.com'],
    ['後面有空白', 'https://example.com '],
    ['前面有換行', '\nhttps://example.com'],
    ['undefined', undefined],
    ['null', null],
    ['數字', 123],
  ])('不合法：%s', (_name, url) => {
    expect(isSafeExternalUrl(url)).toBe(false)
  })
})
