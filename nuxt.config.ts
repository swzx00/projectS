// https://nuxt.com/docs/api/configuration/nuxt-config
// E2E 的假服務是 http://127.0.0.1，只有 E2E 建置才放行
const e2eHosts = process.env.VITE_ENV_MODE === 'e2e' ? ' http://127.0.0.1:*' : ''

export default defineNuxtConfig({
  compatibilityDate: '2024-04-03',
  ssr: true, // 確保 SSR 模式開啟
  devtools: { enabled: true },
  // Nuxt 4.6.4 未指定 host 時會把 devServer.host 解析成 {}，導致 nuxt dev 啟動失敗，因此明確指定
  devServer: { host: 'localhost' },
  typescript: {
    typeCheck: true,
  },
  // 安全標頭：CSP 先用 Report-Only 觀察，確認沒有違規再改為強制。
  // 不可加 Cross-Origin-Opener-Policy（預覽頁依賴 window.opener 與後台通訊）。
  routeRules: {
    '/**': {
      headers: {
        'Content-Security-Policy-Report-Only': [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          `img-src 'self' data: blob: https:${e2eHosts}`,
          `connect-src 'self' https:${e2eHosts}`,
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; '),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      },
    },
  },
  // nitropack 2.14 會把 vue 打包進 server chunk，只留下 ESM 的 vue；pinia 若維持外部的 CJS（pinia.prod.cjs）
  // 會 require('vue') 而失敗（Vercel 執行環境不支援 require ESM，每頁 500），因此 pinia 也一併打包
  nitro: {
    externals: {
      inline: ['pinia'],
    },
  },
  // Vercel Analytics／Speed Insights 2.x 是 Nuxt module：只在 client 注入腳本（正式環境為本站 /_vercel/*）
  modules: [
    '@nuxtjs/tailwindcss',
    '@pinia/nuxt',
    '@nuxtjs/google-fonts',
    '@nuxt/icon',
    '@vercel/analytics',
    '@vercel/speed-insights',
  ],
  googleFonts: {
    families: {
      // 指定您想要的字體
      'Noto Sans': '100..900', // 指定需要的字體粗細
      'Fira Code': '300..700',
      'Noto Serif': '100..900',
    },
  },
  icon: {
    mode: 'svg', // default <Icon> mode applied
    // 圖示集打包進伺服器（devDependencies 的 @iconify-json/*），不向 api.iconify.design 外連；
    // 新增其他集合的圖示時要一併安裝對應的 @iconify-json/<集合>，否則圖示不會顯示
    serverBundle: 'local',
    fallbackToApi: false,
  },
  // dir: { // 自訂目錄名稱
  //   layouts: 'layouts',
  //   middleware: 'middleware',
  //   pages: 'pages',
  //   public: 'public',
  // },
  // imports: {  // 關閉自動導入的元件
  //   autoImport: false,
  // },
  app: {
    // baseURL: '/projectS/',
    head: {
      htmlAttrs: {
        lang: 'zh-Hant-TW', // 設定 <html> 標籤的 lang 屬性
      },
      title: '林家丞 作品集 | Portfolio WebSite Chia-Cheng, Lin',
      meta: [
        { charset: 'utf-8' },
        // 不可加 maximum-scale／user-scalable=no：會禁止手機縮放（無障礙 WCAG 1.4.4）
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
        { name: 'title', content: '林家丞 作品集 | Portfolio WebSite Chia-Cheng, Lin [swzx00]' },
        {
          name: 'description',
          content:
            '這是林家丞的作品集網站，This WebSite is Portfolio of Chia-Cheng, Lin (swzx00)，集結林家丞相關之作品。',
        },
        {
          name: 'keywords',
          content:
            '林家丞, swzx00, 皇家聖, Chia-Cheng, ChiaCheng, Chia-Cheng-Lin, 作品集, Portfolio, Project, ProjectS, 前端開發, 前端設計, 前端工程, 設計, 網頁設計, 平面設計, frontend,design, web',
        },
        // 部署後冒煙測試（.github/workflows/smoke.yml）用來確認固定網址已指向本次部署，只放 commit
        { name: 'app-commit', content: process.env.VERCEL_GIT_COMMIT_SHA || 'local' },
        { name: 'author', content: 'swzx00' },
        { name: 'copyright', content: '林家丞@swzx00' },
        { property: 'og:url', content: 'https://swzx00.vercel.app/' },
        { property: 'og:locale', content: 'zh-Hant-TW' },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: '林家丞 作品集 | Portfolio WebSite Chia-Cheng, Lin [swzx00]' },
        {
          property: 'og:description',
          content:
            '這是林家丞的作品集網站，This WebSite is Portfolio of Chia-Cheng, Lin (swzx00)，集結林家丞相關之作品。',
        },
        { property: 'og:image', content: 'https://swzx00.vercel.app/og-img.jpg' },
        { property: 'og:image:alt', content: '林家丞 作品集' },
        { property: 'og:image:type', content: 'image/jpg' },
      ],
    },
  },
})
