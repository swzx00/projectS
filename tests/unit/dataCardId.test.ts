import { describe, expect, it } from 'vitest'
import { isValidDataCardId } from '../../composables/dataCardId'

describe('isValidDataCardId（SEC-5 路徑穿越防護）', () => {
  it.each(['1', '0', '251201123045', '123456789012345678', '000123'])('合法：%s', (id) => {
    expect(isValidDataCardId(id)).toBe(true)
  })

  it.each([
    ['空字串', ''],
    ['19 位數字', '1234567890123456789'],
    ['上層目錄', '..'],
    ['路徑穿越', '../admin'],
    ['編碼後的穿越', '..%2Fadmin'],
    ['科學記號', '1e3'],
    ['前面有空白', ' 1'],
    ['後面有空白', '1 '],
    ['負號', '-1'],
    ['小數', '1.0'],
    ['全形數字', '１２'],
    ['十六進位', '0x1'],
    ['結尾換行', '1\n'],
    ['夾帶斜線', '1/2'],
    ['夾帶問號', '1?a=b'],
    ['英文字母', 'abc'],
    ['script', '<script>1</script>'],
  ])('不合法：%s', (_name, id) => {
    expect(isValidDataCardId(id)).toBe(false)
  })
})
