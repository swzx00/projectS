import { beforeAll, describe, expect, it, vi } from 'vitest'
import dataResume from '../../server/data/dataResume.json'

// server/api 使用 Nitro 的全域 defineEventHandler，這裡換成直接回傳 handler
beforeAll(() => {
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
})

const isString = (value: unknown) => typeof value === 'string'

describe('server/api/dataResume', () => {
  it('回傳 { dataResume, error: null }', async () => {
    const { default: handler } = (await import('../../server/api/dataResume')) as unknown as {
      default: () => Promise<{ dataResume: unknown; error: unknown }>
    }
    const result = await handler()
    expect(result.error).toBeNull()
    expect(result.dataResume).toEqual(dataResume)
  })
})

// 履歷資料是手改的 JSON：欄位缺漏或型別錯誤會讓 /resume 整頁壞掉（只檢查結構，不檢查內容）
describe('dataResume.json 結構（對應 composables/interface.ts 的 DataResume）', () => {
  const person = (dataResume as unknown as Record<string, unknown>[])[0]

  it('是只有一筆資料的陣列', () => {
    expect(Array.isArray(dataResume)).toBe(true)
    expect(dataResume).toHaveLength(1)
  })

  it.each([
    'id',
    'name',
    'introduction',
    'picture',
    'birthday',
    'residence',
    'marital',
    'email',
    'phone',
    'contactTime',
    'autobiography',
  ])('字串欄位 %s 存在', (key) => {
    expect(isString(person[key])).toBe(true)
  })

  it('military 有 militaryType、militaryDischarge', () => {
    const military = person.military as Record<string, unknown>
    expect(isString(military.militaryType)).toBe(true)
    expect(isString(military.militaryDischarge)).toBe(true)
  })

  it.each([
    ['experience', ['company', 'title', 'description', 'start', 'end']],
    ['education', ['school', 'department', 'degree', 'graduation', 'start', 'end']],
    ['languages', ['languagesType', 'languagesLevel']],
    ['portfolios', ['url', 'qrcode']],
  ])('%s 是非空陣列且每筆欄位齊全', (key, fields) => {
    const list = person[key] as Record<string, unknown>[]
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
    for (const item of list) {
      for (const field of fields) expect(isString(item[field]), `${key}.${field}`).toBe(true)
    }
  })

  it('portfolios 的 github 為字串或 null', () => {
    for (const item of person.portfolios as Record<string, unknown>[]) {
      expect(item.github === null || item.github === undefined || isString(item.github)).toBe(true)
    }
  })

  it('skills 每筆有 skillsType 與 skillsContent（字串或 { title, proficiency }）', () => {
    const skills = person.skills as { skillsType: unknown; skillsContent: unknown[] }[]
    expect(skills.length).toBeGreaterThan(0)
    for (const skill of skills) {
      expect(isString(skill.skillsType)).toBe(true)
      expect(Array.isArray(skill.skillsContent)).toBe(true)
      for (const content of skill.skillsContent) {
        if (typeof content === 'string') continue
        const detail = content as Record<string, unknown>
        expect(isString(detail.skillsContentTitle)).toBe(true)
        expect(isString(detail.skillsContentProficiency)).toBe(true)
      }
    }
  })
})
