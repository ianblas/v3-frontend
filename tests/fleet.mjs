import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet, demoFleet, PITCH, STOP } from '../src/fleet.mjs'
import { gasBuses, bitcoinBuses, nextBase, bitcoinIDs, outstanding } from '../src/projections.mjs'
test('bus bodies stay clear for the entire brake and departure cycle', () => {
  let last = Infinity
  for (let frame = 0; frame <= 4000; frame++) {
    const state = fleet(frame / 1000)
    assert.ok(state.front - state.leaving >= PITCH - 1e-8)
    assert.ok(state.front >= STOP && state.front <= last)
    last = state.front
    const [a, b] = demoFleet(frame / 4000, 640)
    assert.ok(b - a >= PITCH)
  }
  assert.equal(last, STOP)
  assert.equal(fleet(0).doors, 0)
  assert.equal(fleet(4).doors, 1)
  assert.equal(fleet(4).signal, 0)
})
test('gas packing preserves sender order, skips unaffordable transactions and uses remaining room', () => {
  const block = { limit: 63000, used: 31500, baseFee: 10, rows: [] }
  const rows = [
    ['x', 2, 21000, 150],
    ['x', 1, 42000, 15],
    ['y', 0, 42000, 14],
    ['z', 0, 21000, 9],
  ].map(([from, nonce, gas, fee]) => ({ from, nonce, gas, fee, id: from + nonce }))
  assert.deepEqual(
    gasBuses(rows, block).map((b) => b.ids),
    [['x1', 'x2'], ['y0'], [], [], ['z0']],
  )
  assert.equal(gasBuses(rows, block, 1).length, 1)
  assert.equal(gasBuses([], block).length, 0)
  assert.equal(nextBase(10, 63000, 63000), 11.25)
  assert.equal(nextBase(10, 0, 63000), 8.75)
})
test('Bitcoin limits and tail aggregate never invent an extra block', () => {
  const full = { blockVSize: 999900, nTx: 2500, medianFee: 4 }
  const projections = [...Array(7).fill(full), { blockVSize: 85000000, nTx: 90000 }]
  assert.equal(bitcoinBuses(projections).length, 5)
  assert.equal(bitcoinBuses(projections, 30).length, 7)
  assert.equal(bitcoinBuses([full]).length, 1)
  assert.equal(bitcoinBuses([]).length, 0)
})
test('confirmation reconciliation preserves the underlying delta base', () => {
  const snapshot = { at: 5, ids: ['a', 'b'], rows: [{ id: 'b' }, { id: 'a' }] }
  const next = outstanding(snapshot, [{ rows: [{ id: 'b' }] }])
  assert.deepEqual(next.ids, ['a'])
  assert.deepEqual(next.rows, [{ id: 'a' }])
  assert.deepEqual(bitcoinIDs(snapshot, { base: 5, removed: ['b'], ids: ['c'], total: 2 }), [
    'a',
    'c',
  ])
  assert.throws(() => bitcoinIDs(snapshot, { base: 3, total: 2 }))
  assert.throws(() => bitcoinIDs(null, { ids: ['c'], total: 2 }))
})
import { boardFrom } from '../src/fleet.mjs'
test('boarding completes inside the door before the bus can accelerate', () => {
  for (let i = 0; i < 116; i++) {
    const x = 128 + i,
      y = 200 + i * 3
    const start = boardFrom(x, y, 0, i)
    const end = boardFrom(x, y, start.duration + 0.001, i)
    assert.equal(start.x, x)
    assert.equal(start.y, y)
    assert.equal(end.x, 370)
    assert.equal(end.y, 185)
    assert.equal(end.alpha, 1)
    assert.equal(fleet(-start.duration).closing, 1)
  }
})
import { tailTransitions } from '../src/fleet.mjs'
test('tail arrivals and removals keep their distance across interrupted animation', () => {
  const update = tailTransitions()
  const rows = Array.from({ length: 12 }, (_, i) => i)
  for (let i = 0; i < 900; i++) {
    const n = [5, 9, 3, 4, 10, 7, 8, 1, 2][Math.floor(i / 100)]
    const slots = update(rows.slice(0, n), i / 100, i === 240)
    for (let j = 1; j < slots.length; j++)
      assert.ok(slots[j].progress <= slots[j - 1].progress + 1e-9)
  }
  assert.equal(update(rows.slice(0, 2), 12).length, 2)
})

import { vehicleY } from '../src/fleet.mjs'
test('shrinking and reviving a forecast can never put a tail bus into reverse', () => {
  const update = tailTransitions()
  const rows = [1, 2, 3, 4]
  const last = new Map()
  let faded = false
  for (let t = 0; t < 380; t++) {
    const n = t < 78 ? 4 : t < 90 ? 1 : t < 180 ? 4 : t < 201 ? 2 : t < 267 ? 4 : 1
    const slots = update(rows.slice(0, n), t / 100)
    for (const [index, slot] of slots.entries()) {
      const y = vehicleY(STOP, index, slot.progress)
      assert.ok(!last.has(slot) || y <= last.get(slot))
      assert.ok(slot.alpha >= 0 && slot.alpha <= 1)
      if (t === 200 && index === 2)
        faded = slot.alpha < 1 && slot.alpha > 0 && y === STOP + index * PITCH
      last.set(slot, y)
    }
  }
  assert.ok(faded)
  assert.equal(update([1], 5).length, 1)
})

import { confirmedTrim } from '../src/fleet.mjs'
import { confirmedY, cabinBounds } from '../src/boarding.mjs'
import { rearDoorY, doorHalfSpan } from '../src/streetLayout.mjs'

test('confirmed cabins shorten after boarding, within door and seating bounds', () => {
  for (const limit of [4000000, 60000000]) {
    for (const load of [0, 0.25, 0.5, 1, 1.1]) {
      const block = { used: limit * load, limit }
      assert.equal(confirmedTrim(block, 0), 0)
      const trim = confirmedTrim(block)
      assert.equal(trim, 96 * (1 - Math.min(1, load)))
      assert.ok(rearDoorY - trim - doorHalfSpan > 64 + doorHalfSpan)
      assert.equal(confirmedY(cabinBounds.top, trim), cabinBounds.top)
      assert.equal(confirmedY(cabinBounds.bottom, trim), cabinBounds.bottom - trim)
      let previous = 0
      for (let i = 0; i <= 60; i++) {
        const value = confirmedTrim(block, i / 60)
        assert.ok(value >= previous && value <= trim)
        previous = value
      }
      assert.equal(previous, trim)
    }
  }
  assert.equal(confirmedTrim({ used: 0, limit: 0 }), 0)
})
