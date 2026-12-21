import test from 'node:test'
import assert from 'node:assert/strict'
import { sidewalk, pathBetween, walking, waiting, identity } from '../src/crowd.mjs'
import { applyPool } from '../src/projections.mjs'

test('resting positions use the width of the sidewalk without stacking faces', () => {
  for (const seed of [257, 647]) {
    const points = sidewalk(seed)
    assert.deepEqual(points, sidewalk(seed))
    const first = points.slice(0, 40)
    assert.ok(first.filter((p) => p.x < 215).length >= 10)
    assert.ok(first.filter((p) => p.x > 245).length >= 10)
    const distances = points.map((a) =>
      Math.min(...points.filter((b) => a !== b).map((b) => Math.hypot(a.x - b.x, a.y - b.y))),
    )
    assert.ok(distances.filter((d) => d >= 20).length > 100)
  }
})
test('a passenger has a stable appearance through pauses, exits and independent steps', () => {
  const a = identity('a'.repeat(57) + '0000000'),
    b = identity('b'.repeat(57) + '0000000')
  assert.notEqual(a, b)
  const end = { x: 226, y: 204 }
  const path = pathBetween({ x: 97, y: 380 }, end, a, true)
  const start = walking(path, 0, a, true)
  assert.equal(start.flip, true)
  assert.equal(start.alpha, 0)
  let last = start
  for (let j = 1; j <= 180; j++) {
    const p = walking(path, j / 180, a, true)
    assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 2.5)
    assert.ok(p.scale >= last.scale)
    last = p
  }
  assert.equal(last.x, end.x)
  assert.equal(last.y, end.y)
  assert.deepEqual(waiting(end, 3, a, true, false), waiting(end, 3, a, true, false))
  assert.notDeepEqual(waiting(end, 3, a, true, false), waiting(end, 3, b, true, false))
  assert.deepEqual(waiting(end, 3, a, false, false), waiting(end, 5, a, false, false))
})
test('a transaction leaving bus one remains searchable until it leaves the Bitcoin inventory', () => {
  const base = applyPool(
    null,
    { at: 3, total: 2, ids: ['a', 'b'], projected: 1, pending: [{ id: 'a', fee: 3 }] },
    'btc',
  )
  const next = applyPool(
    base,
    { at: 4, base: 3, total: 2, projected: 1, outside: ['a'], pending: [{ id: 'b', fee: 4 }] },
    'btc',
  )
  assert.deepEqual(next.ids, base.ids)
  assert.equal(next.rows[0].id, 'b')
  assert.equal(base.rows[0].id, 'a')
  assert.throws(() => applyPool(next, { at: 5, base: 4, total: 2, projected: 2 }, 'btc'))
  assert.throws(() => applyPool(next, { at: 5, base: 3, total: 2, projected: 1 }, 'btc'))
})
test('coalesced replacements and periodic rebases do not retain old Ethereum riders', () => {
  const a = applyPool(null, { at: 1, total: 1, pending: [{ id: 'a' }] }, 'eth')
  const b = applyPool(
    a,
    { at: 2, base: 1, total: 1, removed: ['a', 'transient'], pending: [{ id: 'b' }] },
    'eth',
  )
  assert.deepEqual(b.ids, ['b'])
  assert.deepEqual(applyPool(b, { at: 3, total: 0 }, 'eth').ids, [])
  assert.throws(() => applyPool(b, { at: 3, base: 2, total: 2 }, 'eth'))
})

import { curbX, queueEdge, marketEdge, threshold, busCenter } from '../src/streetLayout.mjs'
import { boardFrom } from '../src/fleet.mjs'
test('the widened sidewalk is used, with room for the door and no shrink before the curb', () => {
  assert.ok(curbX - marketEdge >= 200)
  assert.ok(curbX + 17 < busCenter - 63)
  for (const seed of [257, 647]) {
    const queue = sidewalk(seed)
    assert.ok(
      queue.some((p) => p.x < 143),
      'waiting area uses the former shop gaps',
    )
    assert.ok(queue.filter((p) => p.x > 300).length >= 12)
    assert.ok(queue.every((p) => p.x <= queueEdge && p.x > marketEdge))
    const start = queue[0]
    const at = (t) => boardFrom(start.x, start.y, t, seed, 0.45)
    const duration = at(0).duration
    for (let j = 0; j < 100; j++) {
      const p = at((j * duration) / 100)
      if (p.x < curbX) assert.equal(p.scale, 1)
    }
    assert.equal(at(duration).x, threshold)
    assert.equal(at(duration).scale, 27 / 34)
  }
})
