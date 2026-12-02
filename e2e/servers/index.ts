// Playwright webServer 啟動的假服務：後端（4010）、後台（4020）、惡意網站（4030）
import { startFakeAdmin } from './fakeAdmin.ts'
import { startFakeBackend } from './fakeBackend.ts'

startFakeBackend(4010)
startFakeAdmin(4020)
startFakeAdmin(4030)

console.log('E2E 假服務已啟動：後端 4010、後台 4020、惡意網站 4030')
