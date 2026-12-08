# projectS

林家丞（swzx00）的作品集網站前台，展示前端與設計作品、履歷與個人介紹。

| 環境     | 網址                          |
| -------- | ----------------------------- |
| 正式環境 | https://swzx00.vercel.app     |
| 開發環境 | https://swzx00-dev.vercel.app |

## 技術架構

- **框架**：Nuxt 4（SSR）+ Vue 3（`<script setup>`）+ TypeScript
- **狀態管理**：Pinia + pinia-plugin-persistedstate
- **樣式**：Tailwind CSS（@nuxtjs/tailwindcss）+ Sass
- **動畫**：GSAP
- **圖示 / 字型**：@nuxt/icon（圖示集以 `@iconify-json/*` 打包在伺服器，不向 Iconify 外連）、@nuxtjs/google-fonts
- **分析**：Vercel Analytics、Vercel Speed Insights
- **部署**：Vercel

## 相關專案

| 專案               | 說明                                            |
| ------------------ | ----------------------------------------------- |
| `projectS`         | 本專案，作品集前台，也提供後台的文章預覽頁      |
| `projectS_backend` | 後端 API（Express），負責資料庫、圖片與登入驗證 |
| `projectS_admin`   | 後台管理系統（Vue），新增、編輯與上線文章       |

## 快速開始

### 1. 環境需求

- Node.js 24（`^24.11.0`，與 Vercel、CI 相同；`package.json` 的 `engines` 為 `24.x`）
- npm

### 2. 安裝套件

```bash
npm install
```

### 3. 設定環境變數

在專案根目錄建立 `.env.development.local`（本機開發）：

```bash
# 環境標示
VITE_ENV_MODE=local

# 後端 API 網址
VITE_API_BASE_URL=http://localhost:4000

# 後台網址（文章預覽時檢查 postMessage 來源）
VITE_ADMIN_BASE_URL=http://localhost:5173

# 前台網址
VITE_FRONTEND_BASE_URL=http://localhost:3000
```

`.env.*` 都不會進版控。只看已上線的文章時，`VITE_API_BASE_URL` 也可以指向開發環境的後端。

### 4. 啟動開發伺服器

```bash
npm run dev
```

開啟 http://localhost:3000。

## 指令

| 指令                    | 說明                           |
| ----------------------- | ------------------------------ |
| `npm run dev`           | 啟動本機開發伺服器             |
| `npm run build`         | 正式建置（包含型別檢查）       |
| `npm run preview`       | 在本機預覽 build 結果          |
| `npm run generate`      | 靜態輸出                       |
| `npm run lint`          | ESLint 檢查                    |
| `npm test`              | 單元與元件測試（Vitest）       |
| `npm run test:coverage` | 測試＋覆蓋率（低於下限會失敗） |
| `npx playwright test`   | E2E（會自己建置並啟動假後端）  |

## 頁面

| 路徑                  | 說明                                          |
| --------------------- | --------------------------------------------- |
| `/`                   | 首頁                                          |
| `/about`              | 關於我                                        |
| `/resume`             | 履歷（資料在 `server/data/dataResume.json`）  |
| `/portfolio`          | 全部作品                                      |
| `/portfolio/frontend` | 前端作品，可用 `?tag=` 篩選                   |
| `/portfolio/design`   | 設計作品，可用 `?tag=` 篩選                   |
| `/portfolio/[id]`     | 作品內容（SSR 輸出，設定 title、description） |
| `/preview/[id]`       | 後台文章預覽（只能從後台開啟）                |

## 專案結構

```text
projectS/
├── app.vue              # 根元件
├── assets/css/          # Tailwind 進入點
├── components/          # 元件（Card、Header、Footer、Side、Pagination、Portfolio…）
├── composables/         # API 呼叫、分頁、標籤、動畫；型別在 interface.ts
├── layouts/             # default、design、frontend、preview
├── middleware/          # loading
├── pages/               # 頁面路由
├── plugins/             # pinia-plugin-persistedstate、清除舊版 token
├── public/              # 靜態檔（OG 圖片、履歷 PDF、robots.txt）
├── server/              # Nuxt server API（履歷資料）
├── stores/              # Pinia store
├── nuxt.config.ts
└── tailwind.config.js
```

`components/`、`composables/` 與 `stores/` 會自動匯入。

使用新圖示集的圖示（例如 `mdi:xxx` 以外的新前綴）時，要一併安裝 `npm install -D @iconify-json/<集合>`，否則圖示不會顯示。

## 部署

push 到 GitHub 後，Vercel 會自動部署：

- `dev` 分支 → 開發環境
- `main` 分支 → 正式環境

Vercel 的環境變數要在 Project Settings 設定（上方 4 個 `VITE_*`），正式環境要指向正式的後端與後台。Node.js Version 請設定為 24.x。

## 開發流程

- 從 `dev` 建立 `feat/*`、`fix/*`、`docs/*`、`test/*`（測試與 CI/CD）、`chore/*` 分支，完成後合併回 `dev`。
- 發版時建立 `release-x.y.z` 分支合併到 `main`，並加上 `vX.Y.Z` tag，再把 `main` 合併回 `dev`。
- Commit 訊息格式：`<分支名稱>: <摘要>`，**一律使用英文**，例如 `fix/tag-video-card: fix 'video card' tag never matching`。

## CI

push 任何分支（`release-*` 除外）都會跑 `.github/workflows/ci.yml`，結果看 Actions 頁面的 Job Summary（失敗不推 LINE）：

| 項目                                        | 指令                                      | 失敗時                          |
| ------------------------------------------- | ----------------------------------------- | ------------------------------- |
| 格式                                        | `npx prettier --check .`                  | 擋                              |
| ESLint（含資安規則）                        | `npm run lint`                            | 擋（`no-console` warning 不擋） |
| 型別檢查與建置                              | `npm run build`（`VITE_*` 用假值）        | 擋                              |
| 建置產物密鑰掃描、`VITE_*` 白名單           | `node scripts/check-dist.ts`              | 擋                              |
| 建置產物大小                                | `node scripts/check-size.ts`              | 只提示                          |
| Vercel function 載入與請求                  | `node scripts/check-vercel.ts`（見下方）  | 擋                              |
| 單元與元件測試、覆蓋率下限                  | `npm run test:coverage`                   | 擋                              |
| E2E（獨立的 `e2e` job）                     | `npx playwright test`                     | 擋                              |
| 原始碼與 git 歷史密鑰掃描（`gitleaks` job） | gitleaks（固定版本並驗證 sha256）         | 擋                              |
| Workflow 語法                               | actionlint                                | 擋                              |
| 套件漏洞                                    | `npm audit --omit=dev --audit-level=high` | 只提示                          |

- 測試：單元與元件測試在 `tests/`（Vitest，不連外）；E2E 在 `e2e/`（Playwright），後端、後台、惡意網站都是 `e2e/servers/` 的假服務，因為 SSR 的請求在 Nuxt server 發出，`page.route` 攔不到。Chromium 跑全部案例，Chrome、Edge、Firefox、WebKit 與手機版只跑標記 `@cross` 的案例。本機第一次先 `npx playwright install chromium`。
- 無障礙：`e2e/a11y.spec.ts` 以 axe-core 掃描主要頁面，WCAG 2.1 A／AA 的 serious／critical 違規一律失敗（零基準）。純裝飾的假介面（仿 VS Code 狀態列、仿 Photoshop 圖層面板）標記 `data-decorative` 並排除，規則見 `CLAUDE.md`。
- 站內連結：`e2e/links.spec.ts` 從首頁沿著 SSR 輸出的連結爬過全站（選單、麵包屑、卡片、文章頁），站內連結被導向 `/error404` 時失敗；外部連結不檢查。
- Vercel function：Vercel 的執行環境不支援 `require()` 載入 ES Module，本機與 CI 的 Node 24 預設支援，一般 build 與 E2E 測不出來。CI 以 `NITRO_PRESET=vercel npm run build` 再建置一次，用 `NODE_ENV=production node --no-experimental-require-module scripts/check-vercel.ts` 載入 function 並請求 `/`、`/about`，都要回 200；本機可用同樣的指令重現（輸出在 `.vercel/`，不進版控）。
- 部署後冒煙測試：`.github/workflows/smoke.yml` 在 Vercel 部署成功後檢查固定網址（`main` → PROD、`dev` → DEV），失敗推 LINE（Email 備援）。DEV 有 Vercel Authentication，需在 repo secrets 設定 `VERCEL_AUTOMATION_BYPASS_SECRET`。
- 密鑰掃描：`gitleaks` job 掃描原始碼與完整 git 歷史（`--redact`，輸出不顯示密鑰），誤判時把 log 中的 Fingerprint 加進 `.gitleaksignore`（一行一個），不可關掉整條規則。不小心 commit 了密鑰時，處理方式見 `CLAUDE.md`「公開 repo 注意事項」。
- 對 `dev`／`main` 開 PR 時另跑 `dependency-review`（新增套件有 high 以上漏洞時失敗）。
- `codeql.yml`：push `dev`／`main`、PR 與每週五 01:00 掃描程式碼，結果在 Security 頁籤。
- `dependabot.yml`：每週五 01:00（台灣時間）開套件與 Actions 的更新 PR 到 `dev`。
- 本 repo 是公開的：`ci.yml` 不使用 secret、不使用 `pull_request_target`。資安問題的回報方式見 `SECURITY.md`。

## 開發環境建議

使用 [VS Code](https://code.visualstudio.com/)，並安裝：

- [Vue - Official](https://marketplace.visualstudio.com/items?itemName=Vue.volar)
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [EditorConfig](https://marketplace.visualstudio.com/items?itemName=EditorConfig.EditorConfig)
- [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
- [Tailwind CSS IntelliSense](https://marketplace.visualstudio.com/items?itemName=bradlc.vscode-tailwindcss)
