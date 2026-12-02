import type { ResponseData, FetchResult } from './interface'

// 抓取單篇已上線文章（/public/dataCard/:id）。不負責導頁：
// 頁面以 useAsyncData 在 SSR 呼叫，notFound 為 true 時由頁面導向 /error404（server 端會回 302）
export async function useSingleDataFetch(id: string): Promise<FetchResult> {
  // 使用 Vite 環境變數
  const baseUrl = import.meta.env.VITE_API_BASE_URL || ''

  // 與後端回 400（無效的 ID）時相同處理，且不發出請求
  if (!isValidDataCardId(id)) {
    return { data: null, pending: false, error: '無效的 ID', notFound: true }
  }

  try {
    // route param 已被解碼，需重新編碼，避免 `..%2F` 變成 `../` 造成路徑穿越
    const url = `${baseUrl}/public/dataCard/${encodeURIComponent(id)}`

    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      // 錯誤回應的 body 不一定是 JSON（例如代理伺服器的 HTML 錯誤頁）
      const errorData: ResponseData | null = await response.json().catch(() => null)
      const error = errorData?.error || `API 請求失敗: ${response.status} ${response.statusText}`
      // 400（無效的 ID）、404（找不到）導向 404 頁；500 等伺服器錯誤留在原頁顯示錯誤訊息
      const notFound = response.status === 400 || response.status === 404
      if (!notFound) console.error('資料獲取錯誤:', error)
      return { data: null, pending: false, error, status: response.status, notFound }
    }

    const data: ResponseData = await response.json()

    // 處理 dataCard 為 null 的情況
    if (data.dataCard === null) {
      return { data, pending: false, error: '', notFound: true }
    }

    return { data, pending: false, error: '' }
  } catch (err) {
    console.error('資料獲取錯誤:', err)
    return {
      data: null,
      pending: false,
      error: err instanceof Error ? err.message : '資料獲取失敗',
    }
  }
}
