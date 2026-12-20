import { test } from 'node:test'
import assert from 'node:assert/strict'
import { busMap, hitCell, zoomAt } from '../src/busMap.mjs'
test('a full Bitcoin roster fits in one map with one area-proportional tile per ID', () => {
  const ids = Array.from({ length: 7000 }, (_, i) => String(i))
  const rows = new Map(ids.map((id, i) => [id, { vsize: ((i * 731) % 211) + 68, fee: i % 3 }]))
  const cells = busMap(ids, rows, false, (r) => r.fee)
  assert.deepEqual(new Set(cells.map((c) => c.id)), new Set(ids))
  const total = [...rows.values()].reduce((n, t) => n + t.vsize, 0)
  const levels = new Map()
  for (const c of cells) {
    assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1 + 1e-9 && c.y + c.h <= 1 + 1e-9)
    assert.ok(Math.abs(c.w * c.h - c.size / total) < 1e-10)
    if (levels.has(c.rate)) assert.equal(c.level, levels.get(c.rate))
    levels.set(c.rate, c.level)
  }
  assert.ok(levels.get(2) > levels.get(1) && levels.get(1) > levels.get(0))
  for (let i = 0; i < cells.length; i += 31) {
    const c = cells[i]
    assert.equal(hitCell(cells, c.x + c.w / 2, c.y + c.h / 2).id, c.id)
  }
})
test('ETH tile area tracks requested gas and zoom preserves the selected point', () => {
  const rows = new Map([
    ['x', { gas: 21000 }],
    ['y', { gas: 63000 }],
  ])
  const cells = busMap([...rows.keys()], rows, true, () => 1)
  assert.deepEqual(
    cells.map((c) => c.id),
    ['x', 'y'],
  )
  assert.ok(Math.abs(cells[1].w * cells[1].h - 0.75) < 1e-9)
  const origin = { x: 0, y: 0, z: 1 }
  const view = zoomAt(origin, 3, 0.25, 0.75)
  assert.equal((0.25 - view.x) / view.z, 0.25)
  assert.equal((0.75 - view.y) / view.z, 0.75)
  assert.deepEqual(zoomAt(view, 1, 0.25, 0.75), origin)
  assert.deepEqual(
    busMap([], rows, true, () => 1),
    [],
  )
})

test('block order is independent of size, fee, and receipt availability', () => {
  const ids = Object.freeze(['a', 'b', 'c', 'd', 'e'])
  const rows = new Map(
    ids.map((id, i) => [
      id,
      { used: (i + 1) * 21000, gas: (6 - i) * 30000, vsize: 100 + i * 25, fee: [1, 5, 5, 2, 8][i] },
    ]),
  )
  for (const [eth, measured] of [
    [false, false],
    [true, false],
    [true, true],
  ]) {
    const included = busMap(ids, rows, eth, (r) => r.fee, measured, 'block')
    assert.deepEqual(
      included.map((c) => c.id),
      ids,
    )
    assert.equal(hitCell(included, 0, 0).id, 'a')
    assert.equal(hitCell(included, 0.9999, 0.9999).id, 'e')
    assert.equal(included[0].size, measured ? 21000 : eth ? 180000 : 100)
    const pending = busMap(ids, rows, eth, (r) => r.fee)
    assert.deepEqual(
      pending.map((c) => c.id),
      ['e', 'b', 'c', 'd', 'a'],
    )
    for (const [i, c] of pending.entries()) {
      assert.equal(c.index, i)
      assert.equal(c.level, included.find((t) => t.id === c.id).level)
    }
  }
})
test('interleaved large and small transactions tile the full block in ordered regions', () => {
  const ids = Array.from({ length: 351 }, (_, i) => String(i))
  const rows = new Map(ids.map((id, i) => [id, { gas: i % 23 === 0 ? 16000000 : 21000 + i }]))
  const cells = busMap(ids, rows, true, () => 1, false, 'block')
  assert.ok(Math.abs(cells.reduce((sum, c) => sum + c.w * c.h, 0) - 1) < 1e-9)
  for (const [i, c] of cells.entries()) {
    assert.equal(hitCell(cells, c.x + c.w / 2, c.y + c.h / 2).id, ids[i])
    for (const next of cells.slice(i + 1)) {
      assert.ok(c.x + c.w <= next.x + 1e-9 || c.y + c.h <= next.y + 1e-9)
    }
  }
})
