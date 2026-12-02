// 文章頁 meta description：取內文前段，換行與連續空白合併成一個空格，超過長度以「…」截斷
export const toMetaDescription = (content: unknown, maxLength = 120): string => {
  if (typeof content !== 'string') return ''
  const text = content.replace(/\s+/g, ' ').trim()
  const chars = Array.from(text) // 以字元（非 UTF-16 code unit）計算，避免切壞 emoji
  return chars.length > maxLength ? `${chars.slice(0, maxLength).join('').trimEnd()}…` : text
}
