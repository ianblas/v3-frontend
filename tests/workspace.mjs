import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadWorkspace, windowName, windowTarget } from '../src/workspace.mjs'
test('workspace keeps order, bounds, maximize restore point, titles and settings', () => {
  const rect = { x: 6, y: 6, w: 1000, h: 810 },
    previous = { x: 200, y: 220, w: 410, h: 540 }
  const tx = '0x' + 'a'.repeat(64)
  const saved = loadWorkspace(() =>
    JSON.stringify({
      settings: 'Data',
      windows: [
        { key: 'settings', minimized: true },
        { key: 'eth:tx:' + tx, name: '  Big   swap ', rect, previous },
        { key: 'eth:bus:15' },
        { key: 'eth:tx:' + tx },
      ],
    }),
  )
  assert.equal(saved.settings, 'Data')
  assert.deepEqual(
    saved.windows.map((w) => w.key),
    ['settings', 'eth:tx:' + tx, 'eth:bus:15'],
  )
  assert.deepEqual(saved.windows[1].geometry, { rect, previous })
  assert.equal(saved.windows[0].minimized, true)
  assert.equal(saved.windows[1].name, 'Big swap')
  assert.equal(saved.windows[1].target.initial, tx)
  assert.equal(saved.windows[2].target.initial, 'bus:15')
  assert.equal(windowName('   '), '')
  assert.equal(windowName('a'.repeat(90)).length, 80)
})
test('bad entries cannot start feeds, inject provider URLs or break a valid workspace', () => {
  for (const s of ['{', '{}', 'null']) assert.equal(loadWorkspace(() => s).windows.length, 0)
  const invalid = [
    '__proto__',
    'eth:bus:-1',
    'eth:bus:NaN',
    'eth:tx:x',
    'btc:house:toString',
    'eth:pool:h0:10:https://a',
    'ltc:block:h0:Unknown',
    'xyz:bus:0',
  ]
  const result = loadWorkspace(() =>
    JSON.stringify({
      windows: [null, ...invalid.map((key) => ({ key })), { key: 'studio' }, { key: 'mods', rect: { x: 1 } }],
    }),
  )
  assert.deepEqual(
    result.windows.map((w) => w.key),
    ['mods'],
  )
  assert.equal(result.windows[0].geometry, undefined)
  assert.equal(windowTarget('btc:block:abcd:Stats').blockId, 'abcd')
  assert.equal(windowTarget('ltc:house:litecoin-space').house, 'litecoin-space')
  assert.equal(windowTarget('eth:pool:h0:10:publicnode').initial, '')
})

test('legacy block list windows reopen as a single block inspector', () => {
  const saved = loadWorkspace(() =>
    JSON.stringify({
      windows: [
        { key: 'eth:block:abc:Blocks', name: 'Saved' },
        { key: 'eth:block:abc:Transactions' },
      ],
    }),
  )
  assert.equal(saved.windows.length, 1)
  assert.equal(saved.windows[0].key, 'eth:block:abc:Transactions')
  assert.equal(saved.windows[0].target.tab, 'Transactions')
  assert.equal(saved.windows[0].name, 'Saved')
})

test('numbered windows restore the exact height even when minimized or renamed', () => {
  const key = 'ltc:bus:h3232946'
  const { windows } = loadWorkspace(() =>
    JSON.stringify({ windows: [{ key, minimized: true, name: 'Next', height: 123 }, { key }] }),
  )
  assert.equal(windows.length, 1)
  assert.equal(windows[0].height, 3232946)
  assert.equal(windows[0].minimized, true)
  assert.equal(windows[0].name, 'Next')
  assert.equal(windowTarget('eth:bus:h-1'), undefined)
  assert.equal(windowTarget('btc:bus:h0'), undefined)
})

test('retired feature settings reopen on Mods without a rule window', () => {
  const saved = loadWorkspace(() => JSON.stringify({ settings: 'Features', windows: [{ key: 'studio' }] }))
  assert.equal(saved.settings, 'Mods')
  assert.deepEqual(saved.windows, [])
})
