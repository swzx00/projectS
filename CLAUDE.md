# CLAUDE.md

ProjectS 作品集網站的前台（Nuxt 4 + Vue 3 + TypeScript，SSR），部署在 Vercel。作品集文章透過後端 API（`../projectS_backend`）的 `/public/*` 讀取；`/preview/[id]` 是後台（`../projectS_admin`）的文章預覽頁，token 由後台以 `postMessage` 傳入。

## 常用指令

```bash
npm run dev       # 本機開發（http://localhost:3000）
npm run build     # 正式建置（nuxt.config.ts 開啟 typeCheck，會一併做型別檢查）
npm run preview   # 預覽 build 結果
npm run generate  # 靜態輸出（目前部署未使用）
npm run lint      # ESLint 8（.eslintrc.cjs，含 Prettier 規則）
npm test          # 單元與元件測試（Vitest）
npx playwright test  # E2E（Playwright + 假後端；第一次先 npx playwright install chromium）
```

改完程式後至少要跑 `npm run lint`、`npx prettier --check .` 和 `npm run build`，都必須通過（`no-console` 的 warning 是既有狀況）。CI（`.github/workflows/ci.yml`）另外會在 build 後跑 `node scripts/check-dist.ts`（建置產物密鑰掃描與 `VITE_*` 白名單）、`scripts/check-vercel.ts`（以 Vercel preset 建置並在不支援 require(ESM) 的模式下請求頁面）與 actionlint，另有 `gitleaks` job 掃描原始碼與完整 git 歷史的密鑰（固定版本並驗證 sha256，誤判加進 `.gitleaksignore`，不可關掉規則），見 README「CI」。只想做型別檢查時用 `npx nuxi typecheck`。

Node.js 使用 24（`package.json` 的 `engines` 為 `24.x`，與 Vercel、CI 相同；Nuxt 4 要求 `^24.11.0`），版本不符時 `nuxt dev` 會出現 unsupported 警告。

## 架構

Nuxt 預設目錄結構（未使用 `app/` 目錄），`components/`、`composables/`、`stores/` 會自動匯入。

| 目錄 / 檔案      | 內容                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `app.vue`        | 根元件：Loading，以及 token 驗證                                                                       |
| `pages/`         | 頁面路由（見下表）                                                                                     |
| `layouts/`       | `default`、`design`、`frontend`、`preview`                                                             |
| `components/`    | 依區塊分資料夾：`Card`、`Header`、`Footer`、`Side`、`Pagination`、`Portfolio` 等                       |
| `composables/`   | API 呼叫、分頁、標籤、GSAP 動畫；型別定義集中在 `interface.ts`                                         |
| `stores/`        | Pinia：`authStore`（預覽用 token，persist 到 sessionStorage）、`loadingStore`、`hoverStore`            |
| `middleware/`    | `loading`：換頁時顯示 Loading 畫面（見下方說明）                                                       |
| `plugins/`       | `pinia-plugin-persistedstate`、`clear-legacy-token`（清除舊版留在 localStorage 的 token），皆僅 client |
| `server/api/`    | `dataResume`：回傳 `server/data/dataResume.json`（履歷資料，不經過後端）                               |
| `nuxt.config.ts` | 模組（含 Vercel Analytics／Speed Insights 2.x 的 Nuxt module）、Google Fonts、全站 SEO meta            |

### 路由

| 路徑                  | Layout     | 資料來源                                     |
| --------------------- | ---------- | -------------------------------------------- |
| `/`                   | 無         | —                                            |
| `/about`              | `default`  | —                                            |
| `/resume`             | `default`  | `/api/dataResume`（Nuxt server）             |
| `/portfolio`          | `default`  | 後端 `/public/dataCard?page=`                |
| `/portfolio/frontend` | `frontend` | 後端 `/public/dataCard?tag=...&page=`        |
| `/portfolio/design`   | `design`   | 後端 `/public/dataCard?tag=...&page=`        |
| `/portfolio/[id]`     | `default`  | 後端 `/public/dataCard/:id`                  |
| `/preview/[id]`       | `preview`  | 後端 `/admin/preview/:id`（需要 Bearer JWT） |
| `/error404`、其他路徑 | 無         | —                                            |

列表頁的資料請求在 `composables/useDataFetch.ts`，以 `useAsyncData` 在 SSR 時抓取並輸出列表（SEO），hydration 沿用 payload 不重複請求；頁碼與 tag 從 URL query（`?page=`、`?tag=`）讀取，改變時重新抓取；分頁元件透過 `usePagination` 以 `router.push` 更新 query。同一頁面不要重複呼叫 `useDataFetch`（每次呼叫都會各自送出請求）；設計作品側欄的 hover 預覽由 `CardDesign` 把卡片寫入 `hoverStore.hoveredCard`，側欄直接讀取。

文章頁 `/portfolio/[id]` 同樣以 `useAsyncData`（key `dataCard:<id>`）在 SSR 抓取並輸出內容，以 `useHead` 設定 title、description、`og:title`、`og:description`（description 由 `composables/articleSeo.ts` 的 `toMetaDescription` 取內文前 120 字）。`useSingleDataFetch` 不負責導頁，回傳 `notFound` 由頁面以 `navigateTo('/error404')` 導向（SSR 時回 302）。SSR 的請求由 Nuxt server 送出，不經過瀏覽器（沒有 `Origin`，也不受 CSP 限制）。

### Loading 畫面

- `middleware/loading.ts` 換頁時開啟 `AppLoading`，預設 350ms 後關閉。server 端也要開啟（SSR 時 `isLoading` 會傳到 client，client 在 hydration 前也會執行 middleware，兩邊不一致會造成 hydration mismatch），關閉的計時器只在 client 執行。
- 會抓資料的頁面設定 `definePageMeta({ middleware: ['loading'], waitForData: true })` 並呼叫 `usePageLoading(pending)`，等 `pending` 變為 `false` 才關閉。目前套用在 `/portfolio`、`/portfolio/[id]`、`/resume`。
- 新增會抓資料的頁面時，`waitForData` 與 `usePageLoading` 要一起加，只加其中一個會讓 Loading 不關閉或提早關閉。
- 同一頁面只改 query / hash（例如換頁碼）時 middleware 不開啟 Loading，由頁面自己顯示「載入中」。判斷時必須排除 hydration 期間（`useNuxtApp().isHydrating`）：Nuxt 會在 `app:created` 以 `router.replace({ force: true })` 讓 client 再跑一次 middleware，這次 `from` 與 `to` 是同一頁，若略過，server 開啟的 Loading 就不會關閉。
- 資料還沒載入完就離開時，`usePageLoading` 會在卸載時關閉 Loading（新頁面沒有 `waitForData` 時）。

### 預覽頁與 token

- `authStore.idToken` 存的是**後端簽發的 JWT**（名稱 `google_id_token` 是沿用舊名），persist 在 **sessionStorage**（key `google_id_token`），關閉分頁即清除。不要改回 localStorage：token 會長期留在公開前台的網域。
- `/preview/[id]` 開啟後會對 `window.opener` 送出 `{ type: 'ready' }`，後台回傳 `{ token }`；後台登出時送出 `{ type: 'logout' }`。收訊息時必須檢查 `event.origin === VITE_ADMIN_BASE_URL` 且 `event.source === window.opener`。
- `app.vue` 會呼叫後端 `/auth/verify` 驗證 token，後端回 401 時移除 token。
- 預覽頁的載入一律經過 `loadPreview()`，只採用最新一次請求的結果；收到 401 時只移除該次請求使用的 token（等待回應期間 token 可能已被後台送來的新 token 取代）。
- 後端 `/admin/preview/:id` 只允許預覽草稿（`status = 0`）；已上線的文章回 403，前台會導向 `/portfolio/[id]`。
- 修改預覽或登入流程時，要一併確認後端與後台的對應實作。

### API 錯誤處理

後端錯誤回應的格式為 `{ error: string }`，前台顯示錯誤時優先使用 `error`（body 不一定是 JSON，解析要 `.catch(() => null)`）。

| API                    | 狀態碼處理                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| `/public/dataCard`     | 400（page、tag 不合法）/ 500：顯示錯誤訊息。頁碼超出範圍回 200 + 空列表，有資料時導向最後一頁   |
| `/public/dataCard/:id` | 400（無效 ID）/ 404 / `dataCard` 為 null：導向 `/error404`（SSR 回 302）；500：留在原頁顯示錯誤 |
| `/admin/preview/:id`   | **只有 401 移除 token**；403 代表文章已上線（不是驗證失敗），其他錯誤顯示訊息後導向 404         |
| `/auth/verify`         | 只有 401 移除 token；400 / 500 / 網路錯誤保留                                                   |

前台送出前會先避免 400：頁碼非正整數一律視為 1（`useDataFetch` 的 `parsePage`），tag 以 `encodeURIComponent` 編碼。

文章 ID 送出前以 `isValidDataCardId`（`composables/dataCardId.ts`，與後端同規則：1～18 位數字）檢查，並以 `encodeURIComponent` 編碼。route param 是已解碼的值，直接拼進 API 路徑會造成路徑穿越（預覽請求帶有 Bearer token）。

## 測試

- 單元與元件測試放 `tests/`（`unit/` 為純函式、`nuxt/` 用 `@nuxt/test-utils`），共用工具在 `tests/helpers.ts`；覆蓋率低於 `vitest.config.ts` 的 `thresholds` 時 CI 失敗，要補測試而不是調低下限。測試鎖定目前行為，不為了測試修改正式程式。
- E2E 在 `e2e/`：`servers/fakeBackend.ts` 是假後端（回應格式與狀態碼比照 `projectS_backend`，後端改 `/public/*`、`/admin/preview/:id`、`/auth/verify` 時要同步修改），`servers/fakeAdmin.ts` 模擬後台與惡意網站。測試依序執行（共用假後端的狀態），不可連到真實服務。
- 無障礙掃描在 `e2e/a11y.spec.ts`（`@axe-core/playwright`，WCAG 2.1 A／AA，只在 chromium 跑）：serious／critical 違規一律失敗（零基準），不可為了通過測試加 baseline 或放寬。
- 文字與背景的對比至少 4.5:1（18pt 以上或 14pt 粗體以上的大字 3:1）；淺灰底（`bg-gray-200`）上的藍字用 `text-blue-700`、白底用 `text-blue-600` 以上，藍底按鈕用 `bg-blue-600` + `text-white`。調色後用 axe 或對比工具確認。
- 純裝飾、沒有實際資訊的假介面文字（仿 VS Code 狀態列、仿 Photoshop 圖層面板）屬於 WCAG 1.4.3 的 incidental text：加 `aria-hidden="true"` 與 `data-decorative`，axe 測試以 `[data-decorative]` 排除。一般內容不可使用。
- 只有圖示、沒有可見文字的連結或按鈕要加 `aria-label`（例如後台登入連結的 `後台登入（Admin）`），手機版有顯示文字時 `aria-label` 要包含那段文字（WCAG 2.5.3）。
- 站內連結檢查在 `e2e/links.spec.ts`：從首頁沿著 SSR 輸出的 `<a href>` 爬過全站，每個站內連結都要直接回 200（被 302 導向 `/error404` 視為壞連結），外部連結不檢查。只有用 `router.push` 等程式導頁、沒有輸出 `<a href>` 的連結（例如分頁按鈕）不在檢查範圍。
- `nuxt.config.ts` 的 `routeRules` 設定安全標頭，CSP 目前是 Report-Only。不可加 `Cross-Origin-Opener-Policy`（預覽依賴 `window.opener`）。新增外部來源（API、圖片、腳本）時要更新 CSP（圖示由本站提供，不需要 Iconify 的來源）。
- `.github/workflows/smoke.yml` 在 Vercel 部署成功後檢查固定網址；`app-commit` meta 由 `nuxt.config.ts` 寫入，只放 commit。
- Vercel 的執行環境不支援 `require()` 載入 ESM（本機 Node 24 預設支援，一般的 build 與 E2E 測不出來）。nitropack 2.14 起 vue 會打包進 server chunk、只留下 ESM，外部套件若是 CJS 且 `require('vue')`（例如 pinia 3 的 `pinia.prod.cjs`）就會在 Vercel 上每頁 500；pinia 4 已是純 ESM，不需要 `nitro.externals.inline`。CI 的 `scripts/check-vercel.ts` 會檢查這類問題，本機重現：`NITRO_PRESET=vercel npm run build` 後執行 `NODE_ENV=production node --no-experimental-require-module scripts/check-vercel.ts`。

## 環境變數

使用 Vite 的 `.env.[mode]`（`.env.*` 都在 `.gitignore` 內，不會進版控），以 `import.meta.env.VITE_*` 讀取：

| 變數                     | 用途                                               |
| ------------------------ | -------------------------------------------------- |
| `VITE_ENV_MODE`          | 環境標示（`local` / `development` / `production`） |
| `VITE_API_BASE_URL`      | 後端 API 網址                                      |
| `VITE_ADMIN_BASE_URL`    | 後台網址（預覽頁 `postMessage` 的 origin 檢查）    |
| `VITE_FRONTEND_BASE_URL` | 前台網址                                           |

Vercel 上的環境變數要在 Project Settings 分別設定，不會讀取本機的 `.env` 檔。

## 程式風格

- 排版依照 `.editorconfig` 與 `.prettierrc.cjs`：2 空格、LF、不加分號、單引號、`trailingComma: 'all'`、每行 120 字元。
- Tailwind class 排序由 `prettier-plugin-tailwindcss` 處理。
- `tsconfig.json` 為 `strict: false`。
- ESLint 擋 `v-html`、`innerHTML`／`outerHTML`／`insertAdjacentHTML`、`document.write`、`eval`、`new Function`，以及寫入 `localStorage`（token 只能存在 sessionStorage），內容一律用模板插值。
- `.vscode/`、`server/data/dataResume.json` 不套用 Prettier（見 `.prettierignore`）。
- 圖示（`@nuxt/icon`）設定 `serverBundle: 'local'`、`fallbackToApi: false`：圖示集由 devDependencies 的 `@iconify-json/*` 打包進伺服器，不向 `api.iconify.design` 外連。使用新集合（`<集合>:<名稱>` 的前綴）的圖示時，要一併 `npm install -D @iconify-json/<集合>`，否則圖示不會顯示。
- 外部連結（例如文章的 demo）以 `isSafeExternalUrl`（`composables/safeUrl.ts`）檢查，只接受 `http://`、`https://`，不合法就不顯示；`target="_blank"` 的外部連結加 `rel="noopener noreferrer"`。
- viewport 不可加 `maximum-scale`、`user-scalable=no`（會禁止手機縮放，WCAG 1.4.4）。

## 公開 repo 注意事項

本 repo 是**公開**的，包含本檔案在內的所有內容（以及完整的 git 歷史）任何人都看得到。以下內容**不可寫進任何檔案或 commit**：

- 密鑰、token 值、密碼、`.env` 的內容（環境變數只能寫名稱）。
- 後端的防護細節：白名單的判斷方式、rate limit 門檻、Supabase 資料表與權限設定等，這些只寫在後端、後台（private repo）的文件。
- 個人資料：Email、電話等。

不小心 commit 了密鑰時，刪檔案不夠（歷史裡仍查得到），要立即到該服務撤銷並換發新的密鑰。資安問題的回報方式見 `SECURITY.md`。

## Git 流程

- 從 `dev` 建立分支，依類型命名：`feat/*`（新功能）、`fix/*`（修 bug）、`docs/*`（文件）、`test/*`（測試與 CI/CD）、`chore/*`（設定、套件更新），完成後合併回 `dev`。
- 發版時從 `dev` 建立 `release-x.y.z`，更新 `package.json` 版本號（`chore(release): vX.Y.Z`），合併到 `main` 並加上 `vX.Y.Z` tag，再把 `main` 合併回 `dev`。
- `main` 分支會由 Vercel 部署到正式環境。
- Commit 訊息格式：`<分支名稱>: <摘要>`，**一律使用英文**，例如 `fix/tag-video-card: fix 'video card' tag never matching`。
- `.github/`：`ci.yml`（push 任何分支）、`codeql.yml`、`dependabot.yml`（每週五 01:00 開 PR 到 `dev`）。本 repo 是**公開**的：`ci.yml` 不可使用 secret，也不要用 `pull_request_target`；第三方 Actions（`actions/*` 以外）一律固定完整 commit SHA 並註解版本號。
- `npm audit` 的建議若是 `npm audit fix --force`，會把 `nuxt` 降版，不要執行。
- `package.json` 的 `overrides`：`vue`、`tar` 用 `$<套件>` 跟著 dependencies 的版本（寫死版本號時，Dependabot 升級會因 `EOVERRIDE` 失敗）；`vite-plugin-checker` 的 `eslint` 指向 `$eslint`（0.12 以後的 peerOptional 要求 ESLint 9，本專案維持 ESLint 8，且沒有使用它的 ESLint 檢查），否則 `npm install` 會 `ERESOLVE`；`js-beautify` 的 `glob` 指定 `^15.0.14`（`@vue/test-utils` 帶入，glob 15.0.13 以前都有漏洞、14.x 沒有修正版，只有 CLI 用到 `globSync`）；`flat-cache` 的 `rimraf` 指定 `^6.1.7`（ESLint 8 → `file-entry-cache` 帶入，rimraf 3 依賴有漏洞的 glob 7、6.1.4 以前依賴有漏洞的 glob 14，flat-cache 只用 `require('rimraf').sync`，6 仍相容）；`replace-in-file` 的 `glob` 指定 `^15.0.14`（`tailwind-config-viewer` 帶入，只有 `export` 指令用到 `replace.sync` → `glob.sync`，15 仍相容；非同步的 callback 寫法在 14 起已移除，但沒有被呼叫）。`node-forge`（`listhen` 帶入）指定 `^1.7.0`、`minimatch` 指定 `^11.0.31`，修 `npm audit` 的 high／moderate 警示。`js-yaml`（ESLint 帶入）、`ws`（`happy-dom` 帶入）的修正版在原本的版本範圍內，用 `npm update` 更新 lockfile 即可，不需要 override。`@vercel/nft` 的 `glob` 指定 `^15.0.14`（nitropack 帶入，build 時追蹤要打包的檔案，14.x 沒有修正版；只用到 promise 版的 `glob()`，15 API 相容，改版後要比對 `NITRO_PRESET=vercel` build 產物的檔案數沒有變少）。升級到 ESLint 9 後可移除 `flat-cache` 這條。

## 相關專案

| 專案                  | 說明                                               |
| --------------------- | -------------------------------------------------- |
| `../projectS_backend` | 後端 API（Express + Supabase + Cloudinary）        |
| `../projectS_admin`   | 後台管理系統（Vue 3 + Vite），文章預覽會開啟本專案 |
