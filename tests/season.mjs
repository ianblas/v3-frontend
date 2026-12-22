import test from 'node:test'
import assert from 'node:assert/strict'
import { seasonalTheme, nextMidnight, themeChoice } from '../src/season.mjs'

test('Holiday runs December 1 through January 10 inclusive in local time', () => {
  for (const year of [2026, 2027, 2028]) {
    for (const [month, day, from, to] of [
      [10, 30, 'Default', 'Holiday'],
      [11, 31, 'Holiday', 'Holiday'],
      [0, 10, 'Holiday', 'Default'],
    ]) {
      const now = new Date(year, month, day, 23, 59, 59, 999)
      assert.equal(seasonalTheme(now), from)
      assert.equal(nextMidnight(now), 1)
      assert.equal(seasonalTheme(new Date(now.getTime() + 1)), to)
    }
  }
})
test('seasonal defaults stay automatic and saved overrides win', () => {
  for (const saved of [null, {}, { theme: 'Default' }, { theme: 'Auto' }, { theme: 'unknown' }])
    assert.equal(themeChoice(saved), 'Auto')
  for (const theme of ['Holiday', 'Matrix', 'Default'])
    assert.equal(themeChoice({ theme, manualTheme: true }), theme)
  assert.equal(themeChoice({ theme: 'Matrix' }), 'Matrix')
  assert.equal(themeChoice({ winter: true }), 'Holiday')
})
