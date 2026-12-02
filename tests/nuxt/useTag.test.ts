import { describe, expect, it } from 'vitest'

describe('getIconName（U-P6）', () => {
  it.each([
    ['printed', 'logos:adobe-photoshop'],
    ['video card', 'logos:adobe-photoshop'],
    ["Video'Card", 'logos:adobe-photoshop'],
    ['BANNER', 'logos:adobe-photoshop'],
    ['web', 'logos:adobe-photoshop'],
    ['edm', 'vscode-icons:file-type-templ'],
    ['TypeScript', 'vscode-icons:file-type-typescript-official'],
    ['nuxt', 'vscode-icons:file-type-nuxt'],
    ['vue', 'vscode-icons:file-type-vue'],
    ['tailwind', 'vscode-icons:file-type-tailwind'],
    ['bootstrap', 'devicon:bootstrap'],
    ['javascript', 'vscode-icons:file-type-js-official'],
    ['css', 'vscode-icons:file-type-css'],
    ['html', 'vscode-icons:file-type-html'],
    ['unknown', ''],
    ['', ''],
  ])('%j → %j', (tag, icon) => {
    expect(getIconName('any', tag)).toBe(icon)
  })
})

describe('getIconTitle（U-P6）', () => {
  it.each([
    ['printed', 'Printed'],
    ['Video Card', 'Video Card'],
    ['banner', 'Banner'],
    ['edm', 'Edm Design'],
    ['web', 'Web Design'],
    ['vue', ''],
    ['unknown', ''],
  ])('design：%j → %j', (tag, title) => {
    expect(getIconTitle('design', tag)).toBe(title)
  })

  it.each([
    ['printed', 'Design'],
    ['video card', 'Design'],
    ['banner', 'Design'],
    ['web', 'Design'],
    ['edm', 'Edm'],
    ['typescript', 'Typescript'],
    ['nuxt', 'Nuxt'],
    ['vue', 'Vue'],
    ['tailwind', 'Tailwind'],
    ['bootstrap', 'Bootstrap'],
    ['javascript', 'Javascript'],
    ['css', 'Css'],
    ['html', 'Html'],
    ['unknown', ''],
  ])('frontend：%j → %j', (tag, title) => {
    expect(getIconTitle('frontend', tag)).toBe(title)
  })

  it.each([
    ['printed', 'Web Design'],
    ['web', 'Web Design'],
    ['vue', 'Vue'],
    ['edm', ''],
    ['unknown', ''],
  ])('其他類型（預設）：%j → %j', (tag, title) => {
    expect(getIconTitle('', tag)).toBe(title)
    expect(getIconTitle('all', tag)).toBe(title)
  })
})
