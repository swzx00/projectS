module.exports = {
  env: {
    browser: true,
    es2023: true,
  },
  extends: ['@nuxtjs/eslint-config-typescript', 'prettier'],
  parserOptions: {
    ecmaVersion: 2023,
    sourceType: 'module',
  },
  plugins: ['prettier'],
  overrides: [
    {
      // 測試要能模擬舊版殘留的 localStorage token
      files: ['tests/**'],
      rules: { 'no-restricted-properties': 'off', 'no-restricted-syntax': 'off', 'require-await': 'off' },
    },
    {
      // CI 用的 Node 腳本，輸出就是用 console
      files: ['scripts/**'],
      env: { browser: false, node: true },
      rules: { 'no-console': 'off' },
    },
  ],
  rules: {
    'no-undef': 'off',
    'prettier/prettier': 'error',

    // 資安：鎖住 XSS 的入口（目前程式都沒有使用），內容一律用模板插值或 textContent
    'vue/no-v-html': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-restricted-properties': [
      'error',
      { property: 'innerHTML', message: '不可使用 innerHTML，請改用模板插值或 textContent。' },
      { property: 'outerHTML', message: '不可使用 outerHTML。' },
      { property: 'insertAdjacentHTML', message: '不可使用 insertAdjacentHTML。' },
      { object: 'document', property: 'write', message: '不可使用 document.write。' },
      { object: 'document', property: 'writeln', message: '不可使用 document.writeln。' },
      // 預覽用的後台 JWT 只能存在 sessionStorage（authStore），不可寫進 localStorage
      {
        object: 'localStorage',
        property: 'setItem',
        message: '不可寫入 localStorage：token 只能存在 sessionStorage（見 CLAUDE.md「預覽頁與 token」）。',
      },
    ],
    'no-restricted-syntax': [
      'error',
      {
        selector: "MemberExpression[object.property.name='localStorage'][property.name='setItem']",
        message: '不可寫入 localStorage：token 只能存在 sessionStorage（見 CLAUDE.md「預覽頁與 token」）。',
      },
    ],
  },
}
