import test from 'node:test'
import assert from 'node:assert/strict'
import { arrival, cabinSpot, houses, point, pose, route, POOL } from '../src/motion.mjs'
import { state } from '../src/model.mjs'

test('house exits grow in the door, curve toward the queue and shrink into the bus', () => {
  for (const to of houses) {
    const r = route(6, { fee: 4, to }, true)
    let prev,
      turns = 0
    const stages = new Set()
    for (let i = 2000; i >= 0; i--) {
      const t = i / 100
      const p = pose(r, t, 0.22, 600, true)
      if (!p) continue
      if (prev) {
        assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 2.2)
        if (p.stage === 'exit') {
          assert.ok(p.x > prev.x && p.scale >= prev.scale)
        }
        if (p.stage === 'boarding') assert.ok(p.x >= prev.x && p.scale <= prev.scale)
        if (p.stage === 'approach' && Math.abs(p.y - prev.y) > 0.2 && Math.abs(p.x - prev.x) > 0.2)
          turns++
      } else assert.ok(p.scale < 0.36 && p.alpha < 0.2)
      stages.add(p.stage)
      prev = p
    }
    assert.deepEqual([...stages], ['exit', 'approach', 'queue', 'boarding'])
    assert.ok(turns > 8)
    assert.equal(prev.x, 370)
    assert.equal(prev.alpha, 0)
  }
})
test('walk cycles follow actual travel, including upward queue shuffles', () => {
  for (let i = 0; i < POOL; i++) {
    const r = route(i, { fee: 7 }, false)
    for (let j = 1; j < 560; j++) {
      const t = j / 20
      const p = pose(r, t, 0.22, 720, true)
      if (!p) continue
      const q = point(r, t - 0.012, 0.22, 720)
      const dx = q.x - p.x,
        dy = q.y - p.y
      if (Math.abs(dx) > Math.abs(dy)) {
        assert.equal(Math.floor(p.frame / 3), 2)
        assert.equal(p.flip, dx > 0)
      } else if (Math.abs(dy) > 0.00001) assert.equal(Math.floor(p.frame / 3), dy < 0 ? 1 : 0)
    }
  }
})
test('positions stay continuous when the next bus arrives', () => {
  for (const chain of ['eth', 'btc']) {
    const t = chain === 'eth' ? 12 : 13
    const before = state(chain, t - 0.001),
      after = state(chain, t)
    assert.ok(
      Math.abs(arrival(before, 0, false).remaining - arrival(after, 0, false).remaining - 0.001) <
        1e-8,
    )
  }
})
test('cabin locations are distinct and bounded beyond the old 18 seats', () => {
  const spots = Array.from({ length: 4000 }, (_, i) => cabinSpot(i))
  assert.ok(spots.every((p) => Math.abs(p.x) <= 28 && p.y >= 52 && p.y <= 231))
  assert.equal(new Set(spots.map((p) => p.x + ',' + p.y)).size, spots.length)
})
