import test from 'node:test'
import assert from 'node:assert/strict'
import { cabinMap, tileFlight } from '../src/cabinMap.mjs'
import { busMap, mapPalette } from '../src/busMap.mjs'
import { tipAt } from '../src/insights.mjs'
import { morphPainter, morphSize, walkingDiameter, portraitSize } from '../src/tileMorph.mjs'
import { rearDoorY, threshold, busCenter } from '../src/streetLayout.mjs'
import { cabinBounds } from '../src/boarding.mjs'

const ids = ['large', 'tip', 'capped']
const rows = new Map([
  ['large', { fee: 8, priority: 1, gas: 120000, used: 45000, vsize: 360 }],
  ['tip', { fee: 6, priority: 2, gas: 21000, used: 21000, vsize: 210 }],
  ['capped', { fee: 4.1, priority: 6, gas: 60000, used: 43000, vsize: 200 }],
])
test('cabin areas, ordering and fee colors match the explorer on both streets', () => {
  for (const eth of [true, false])
    for (const confirmed of [false, true]) {
      const base = eth && !confirmed ? 4 : undefined
      const rate = (r) => (base == null ? r.fee : base + tipAt(r, base))
      const cells = busMap(ids, rows, eth, rate, eth && confirmed, confirmed ? 'block' : 'fee')
      const left = cabinMap(ids, rows, eth, base, false, false, confirmed)
      const right = cabinMap(ids, rows, eth, base, true, false, confirmed)
      assert.deepEqual(
        [...left.keys()],
        cells.map((c) => c.id),
      )
      for (const cell of cells) {
        const c = left.get(cell.id)
        const mirrored = right.get(cell.id)
        assert.equal(c.x, -mirrored.x)
        assert.equal(c.y, mirrored.y)
        assert.equal(c.rate, cell.rate)
        assert.equal(c.color, mapPalette(eth, false).ramp[Math.round(cell.level * 127)])
        const { halfWidth, top, bottom } = cabinBounds
        assert.ok(Math.abs((c.w * c.h) / (2 * halfWidth * (bottom - top)) - cell.w * cell.h) < 1e-9)
      }
    }
})
test('incomplete receipts use gas limits and missing sizes do not create a map', () => {
  const data = new Map(rows)
  data.set('tip', { ...rows.get('tip'), used: undefined })
  assert.equal(cabinMap(ids, data, true, undefined, false, false, true).get('large').size, 120000)
  assert.equal(cabinMap([], data, true, 4), undefined)
  data.delete('tip')
  assert.equal(cabinMap(ids, data, true, 4), undefined)
})
test('the rider walks small all the way to the tile and changes shape only at rest', () => {
  const tile = cabinMap(ids, rows, true, 4, false, false).get('tip')
  for (const exiting of [true, false]) {
    const door = tileFlight(tile, exiting ? 1 : 0, exiting)
    assert.equal(door.x, threshold - busCenter)
    assert.equal(door.y, exiting ? rearDoorY : 64)
    assert.equal(door.mix, 0)
    let previous = Infinity
    for (let i = 0; i <= 100; i++) {
      const t = tileFlight(tile, exiting ? 1 - i / 100 : i / 100, exiting)
      if (t.mix > 0) assert.deepEqual([t.x, t.y], [tile.x, tile.y])
      const size = walkingDiameter(40, t.walk)
      assert.ok(size <= previous && size >= 14)
      previous = size
    }
    assert.equal(tileFlight(tile, exiting ? 0 : 1, exiting).mix, 1)
    assert.ok(portraitSize(78, 206) / 3 <= previous)
  }
})
test('a morph grows an opaque silhouette into a full rectangle with no alpha fade', () => {
  const paint = morphPainter(),
    n = morphSize
  const out = new Uint32Array(n * n)
  let previous = 0
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    paint(out, n, 0, 'a'.repeat(64), false, '#008877', t, 4, 4)
    const alpha = new Uint8Array(out.buffer).filter((v, i) => i % 4 === 3)
    assert.ok(alpha.every((a) => a === 0 || a === 255))
    const area = alpha.filter((a) => a === 255).length
    assert.ok(area >= previous)
    if (t === 0) assert.ok(area > 0 && area < n * n)
    previous = area
  }
  assert.equal(previous, n * n)
  assert.equal(new Set(out).size, 1)
})
