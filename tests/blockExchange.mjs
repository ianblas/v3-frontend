import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exchanges, routeExchanges, exchangePose } from '../src/blockExchange.mjs'
import { seating, approachBus } from '../src/seating.mjs'
import { STOP, PITCH } from '../src/fleet.mjs'
import { threshold, rearDoorY, busCenter } from '../src/streetLayout.mjs'

const row = (id) => ({ id, fee: 4, gas: 21000, size: 3 })
function snapshot(height, included, ids, waiting = []) {
  const rows = [...ids.flat(), ...waiting].map(row)
  const pool = { ids: rows.map((t) => t.id), rows, source: 'one' }
  const buses = ids.map((ids) => ({ count: ids.length, ids }))
  return {
    block: { id: 'h' + height, height, parent: 'h' + (height - 1), rows: included.map(row) },
    buses,
    pool,
    seats: seating(pool, buses, 'eth'),
  }
}
const before = snapshot(
  4,
  [],
  [['kept', 'miss', 'lost', 'line'], ['early', 'same', 'later'], ['advance']],
)
const after = snapshot(5, ['kept', 'early'], [['same', 'miss', 'advance'], ['later']], ['line'])
const tile = { x: 7, y: 114, w: 9, h: 12, color: '#8a91dc', diameter: 9 }
const lookup = () => tile
const front = (i) => STOP + (i + 1) * PITCH

test('compare physical buses across a confirmation, including earlier and later surprises', () => {
  const moves = exchanges(before, after, [], 1, lookup, ['miss'])
  assert.deepEqual([...moves.keys()], ['miss', 'lost', 'line', 'early', 'later', 'advance'])
  assert.deepEqual(
    [...moves.values()].map((m) => [m.from, m.to]),
    [
      [-1, 0],
      [-1, undefined],
      [-1, undefined],
      [0, -1],
      [0, 1],
      [1, 0],
    ],
  )
  assert.equal(moves.get('miss').pinned, true)
  const wait = { x: 245, y: 281 }
  const hold = routeExchanges(moves, after, new Map([['line', wait]]))
  for (const m of moves.values()) {
    const pose = (t) => exchangePose(m, t, front, lookup)
    assert.equal(pose(1).mix, 1)
    assert.equal(pose(1).x, busCenter + tile.x)
    assert.equal(pose(1).y, front(m.from) + tile.y)
    assert.equal(pose(m.exitAt).x, threshold)
    assert.equal(pose(m.exitAt).y, front(m.from) + rearDoorY)
    assert.ok(hold >= m.exitAt + 0.3)
    if (m.to != null) {
      assert.equal(pose(m.enter).x, threshold)
      assert.equal(pose(m.enter).y, front(m.to) + 64)
      assert.equal(pose(m.finish - 0.00001).y, front(m.to) + tile.y)
      if (m.to === -1) assert.ok(hold >= m.enter)
    }
    if (m.id === 'lost') assert.equal(pose(m.enter).alpha, 0)
    if (m.id === 'line') assert.equal(pose(m.enter).y, wait.y)
    assert.equal(pose(m.finish), undefined)
  }
})
test('skip replay on initial sync, a feed switch, a reorganization or a height gap', () => {
  for (const next of [
    before,
    { ...after, pool: { ...after.pool, source: 'other' } },
    { ...after, block: { ...after.block, parent: 'fork' } },
    snapshot(6, [], []),
  ])
    assert.equal(exchanges(before, next, [], 0).size, 0)
  assert.equal(exchanges(null, after, [], 0).size, 0)
})
test('do not manufacture exits for someone already walking, or a seat for a missing ID', () => {
  const trip = approachBus(row('miss'), 'eth', 0, 4, 0, 800, { x: 230, y: 260 })
  const moves = exchanges(before, after, [trip], 0, lookup, [])
  routeExchanges(moves, after, new Map())
  const m = moves.get('miss')
  const p = exchangePose(m, 0, front, lookup)
  assert.equal(p.x, 230)
  assert.equal(p.y, 260)
  const newer = snapshot(5, ['kept', 'early'], [['line'], ['miss']])
  routeExchanges(moves, newer, new Map())
  assert.equal(m.to, 1)
  assert.equal(moves.get('early').to, -1)
  assert.equal(moves.get('lost').to, undefined)
})
test('every displaced ID is accounted for even above the animation pool size', () => {
  const ids = Array.from({ length: 4500 }, (_, i) => String(i))
  const old = snapshot(1, [], [ids])
  const next = snapshot(2, ids.slice(0, 500), [ids.slice(500)])
  const moves = exchanges(old, next, [], 1, undefined, [])
  assert.equal(moves.size, 4000)
  routeExchanges(moves, next, new Map())
  for (const m of moves.values()) {
    assert.equal(m.to, 0)
    assert.ok(Number.isFinite(exchangePose(m, m.enter, front).x))
  }
})

import { bitcoinForecast } from '../src/bitcoinPacking.mjs'
import { applyPool } from '../src/projections.mjs'
import { projectionExits } from '../src/blockExchange.mjs'
import { incoming } from '../src/seating.mjs'

const offer = (id, fee, vsize = 249.5) => ({ id, fee, vsize, size: 2 })
function candidate(pool) {
  const buses = bitcoinForecast(pool, 1)
  return {
    pool,
    buses,
    block: { id: 'same', height: 100, rows: [] },
    seats: seating(pool, buses, 'btc'),
  }
}
test('BTC tracks an actual projection delta even with 100k IDs, no confirmation and no visible waiting slot', () => {
  const ids = Array.from({ length: 100000 }, (_, i) => String(i))
  const pending = ids.slice(5000, 9000).map((id, i) => offer(id, i + 1))
  const blocks = [
    { nTx: 4000, blockVSize: 1e6 },
    { nTx: 2000, blockVSize: 998000 },
  ]
  const a = applyPool(
    null,
    { at: 1, total: ids.length, ids, pending, projected: 4000, blocks },
    'btc',
  )
  const lost = ids.slice(5000, 5250)
  const arrivals = ids.slice(9500, 9750).map((id) => offer(id, 8000))
  const b = applyPool(
    a,
    {
      at: 2,
      base: 1,
      total: ids.length,
      outside: lost,
      pending: arrivals,
      projected: 4000,
      blocks,
    },
    'btc',
  )
  const old = candidate(a),
    next = candidate(b)
  const moves = projectionExits(old, next, [], 100, lookup, [lost[0]], new Map())
  assert.equal(moves.size, 250)
  assert.equal(moves.get(lost[0]).pinned, true)
  assert.equal(moves.get(lost[0]).start, 100)
  assert.equal(routeExchanges(moves, next, new Map()), 0)
  assert.equal(next.buses[0].load, 0.998)
  assert.equal(next.buses[1], undefined)
  for (const id of lost) {
    const m = moves.get(id)
    assert.equal(m.from, 0)
    assert.equal(m.to, undefined)
    const f = () => STOP + 27
    assert.equal(exchangePose(m, m.start, f, lookup).y, STOP + 27 + tile.y)
    assert.equal(exchangePose(m, m.exitAt, f, lookup).y, STOP + 27 + rearDoorY)
    assert.equal(exchangePose(m, m.finish - 0.0001, f, lookup).alpha, 0)
  }
  assert.equal(projectionExits(next, old, [], 100.2, lookup, [], moves).size, 500)
  routeExchanges(moves, old, new Map())
  assert.equal(moves.get(lost[1]).to, 0)
  assert.equal(
    incoming(next, old, [], new Map(), 100.2, 800, 'btc', 116, undefined, moves).length,
    0,
  )
})
test('an overfull candidate prioritizes sat/vB, keeps fractional vbytes and leaves room for smaller transactions', () => {
  const low = offer('low', 0.2, 100)
  const high = offer('high', 33, 100)
  const small = offer('small', 1, 75.25)
  const large = offer('large', 9, 997824.75)
  const medium = offer('medium', 2, 100)
  const pool = { rows: [low, small, large], blocks: [], ids: ['low', 'small', 'large'] }
  const old = candidate(pool)
  const next = candidate({
    ...pool,
    rows: [low, medium, large, small, high],
    ids: [...pool.ids, 'medium', 'high'],
  })
  assert.deepEqual(next.buses[0].ids, ['high', 'large', 'small'])
  assert.equal(next.buses[0].load, 0.998)
  const moves = projectionExits(old, next, [], 10, lookup, [], new Map())
  assert.deepEqual([...moves.keys()], ['low'])
  const queue = new Map([['low', { x: 220, y: 531 }]])
  routeExchanges(moves, next, queue)
  assert.equal(exchangePose(moves.get('low'), moves.get('low').enter, () => STOP).y, 531)
  const already = projectionExits(
    next,
    { ...next, buses: [{ count: 3 }] },
    [],
    10,
    lookup,
    [],
    new Map(),
  )
  assert.equal(already.size, 0)
})
test('TxStreet builds its own BTC blocks across provider boundaries and animates every seat transfer', () => {
  const rows = Array.from({ length: 800 }, (_, i) => offer('tx' + i, 801 - i, 2495))
  const build = (rows) => {
    const pool = {
      rows,
      ids: rows.map((t) => t.id),
      blocks: [{ nTx: 12, blockVSize: 40000, medianFee: 1234 }],
    }
    const buses = bitcoinForecast(pool, 2)
    return { ...candidate(pool), buses, seats: seating(pool, buses, 'btc') }
  }
  const old = build(rows.slice().reverse())
  const bids = Array.from({ length: 180 }, (_, i) => offer('fresh' + i, 1000 + i, 2495))
  const next = build(rows.concat(bids))
  assert.deepEqual(
    next.buses.map((b) => b.count),
    [400, 400],
  )
  assert.equal(next.seats.assignments.get('tx399'), 1)
  assert.equal(next.seats.assignments.has('tx620'), false)
  assert.equal(next.seats.waiting.length, 180)
  const moves = projectionExits(old, next, [], 100, lookup, [], new Map())
  assert.equal(moves.size, 360)
  assert.equal(routeExchanges(moves, next, new Map()), 0)
  const m = moves.get('tx399'),
    top = (i) => STOP + i * PITCH
  assert.equal(m.from, 0)
  assert.equal(m.to, 1)
  assert.equal(exchangePose(m, m.exitAt, top, lookup).y, STOP + rearDoorY)
  assert.equal(exchangePose(m, m.enter, top, lookup).y, STOP + PITCH + 64)
  assert.equal(exchangePose(m, m.finish - 1e-6, top, lookup).y, STOP + PITCH + tile.y)
  const trips = incoming(old, next, [], new Map(), 100, 800, 'btc', 116, undefined, moves)
  assert.ok(trips.every((t) => t.rider.id.startsWith('fresh')))
  assert.equal(next.buses[1].median, 381.5)
})
test('known pending ancestry competes on combined fees and never admits an unresolved child', () => {
  const rows = [
    offer('parent', 1, 200),
    { ...offer('child', 19, 200), parents: ['parent'] },
    offer('other', 9, 120),
    { ...offer('unknown', 200), parents: ['missing'] },
    { ...offer('cycle', 200), parents: ['cycle'] },
  ]
  const pool = { rows, ids: [...rows.map((t) => t.id), 'missing'] }
  assert.deepEqual(bitcoinForecast(pool)[0].ids, ['parent', 'child', 'other'])
  assert.deepEqual(bitcoinForecast({ ...pool, ids: pool.ids.slice(0, -1) })[0].ids, [
    'unknown',
    'parent',
    'child',
    'other',
  ])
})

test('package prices update after high-rate and shared parents land, independent of source order', () => {
  const rows = [
    offer('fast', 100, 100),
    { ...offer('slow', 1, 100), parents: ['fast'] },
    offer('cheap', 1, 100),
    { ...offer('child', 39, 100), parents: ['cheap'] },
    { ...offer('sibling', 15, 100), parents: ['cheap'] },
    offer('middle', 12, 100),
    offer('lower', 6, 100),
  ]
  const expected = ['fast', 'cheap', 'child', 'sibling', 'middle', 'lower', 'slow']
  for (const list of [rows, rows.slice().reverse()]) {
    assert.deepEqual(bitcoinForecast({ ids: expected, rows: list })[0].ids, expected)
  }
})

test('a child cannot backfill an earlier block when a parent only fits the next one', () => {
  const rows = [
    offer('large', 120, 997900),
    offer('parent', 99, 200),
    { ...offer('child', 33, 75), parents: ['parent'] },
    offer('tail', 21, 100),
  ]
  const pool = { rows, ids: rows.map((t) => t.id) }
  assert.deepEqual(
    bitcoinForecast(pool).map((b) => b.ids),
    [
      ['large', 'tail'],
      ['parent', 'child'],
    ],
  )
})
