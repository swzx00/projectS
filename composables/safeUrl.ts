// 外部連結（例如文章的 demo）只接受 http:// 或 https://，擋下 javascript:、data: 等協定
// 前後有空白一律視為不合法：NuxtLink 會把開頭有空白的網址當成站內路徑
export const isSafeExternalUrl = (url: unknown): url is string => {
  if (typeof url !== 'string' || !/^https?:\/\/\S/i.test(url) || url.trim() !== url) return false
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol)
  } catch {
    return false
  }
}
