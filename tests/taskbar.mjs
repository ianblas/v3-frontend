import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dockLayout, followKey } from '../src/taskbar.mjs'
import { windowId } from '../src/navigation.mjs'

test('a transaction, its pending inspector and the follow share one slot per chain', () => {
  const hash = 'd'.repeat(64)
  const open = windowId('btc', {}, hash.toUpperCase())
  const pins = new Set(['btc', 'ltc'].map((c) => followKey(c, hash, new Set([open]))))
  assert.ok(pins.has(open))
  assert.equal(pins.size, 2)
  const full = dockLayout(460, [open], open, [open], pins)
  assert.equal(full.shown.size, 2)
  assert.equal(full.more, 0)
  const small = dockLayout(315, [open, 'settings'], open, [open, 'settings'], pins)
  assert.deepEqual([...small.shown], [open])
  assert.equal(small.more, 2)
  const closed = dockLayout(500, [], undefined, [], pins)
  assert.ok(closed.shown.has(open))
})
test('an address or its project can own a follow and separate inspectors retain their identity', () => {
  const id = '0x' + 'e'.repeat(40)
  const address = 'eth:address:' + id,
    project = 'eth:house:' + id
  assert.equal(followKey('eth', id, new Set()), address)
  assert.equal(followKey('eth', id, new Set([project])), project)
  assert.equal(followKey('eth', id, new Set([address, project])), address)
})
