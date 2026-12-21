import { marketEdge } from '../src/streetLayout.mjs'
import { marketLayout } from '../src/market.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approachBus, approachPose, seating, incoming } from '../src/seating.mjs'
import { identity, doorOpening, doorLead } from '../src/crowd.mjs'
import { boardingPlan, seat, BUS_X } from '../src/boarding.mjs'
import { addresses } from '../src/venues.mjs'
import { PITCH, STOP } from '../src/fleet.mjs'

const rows = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, size: 2, fee: 3, to: addresses[i] }))
const pool = { rows, ids: rows.map((t) => t.id), source: 'one' }
function snapshot(...manifest) {
  const buses = manifest.map((ids) => ({ ids, count: ids.length }))
  return { pool, block: { id: 'head' }, buses, seats: seating(pool, buses) }
}
test('a projected ID waits inside exactly one bus and never in the overflow line', () => {
  for (const { seats } of [snapshot(), snapshot(['b', 'c']), snapshot(['a', 'c'], ['b', 'd'])]) {
    const waiting = seats.waiting.map((r) => r.id)
    assert.equal(waiting.length, seats.outside)
    assert.deepEqual([...waiting, ...seats.assignments.keys()].sort(), pool.ids)
  }
})
test('aggregate capacity reduces overflow without picking invented passengers', () => {
  const inventory = { rows: [], ids: pool.ids }
  const plan = seating(inventory, [{ count: 3 }])
  assert.equal(plan.estimated, true)
  assert.equal(plan.outside, 1)
  assert.equal(plan.assignments.size, 0)
  assert.equal(seating(inventory, [{ count: 12 }]).outside, 0)
})
test('a live arrival uses its real storefront, enters the assigned moving bus and settles at the cached seat', () => {
  for (const index of [0, 1, 4]) {
    const tx = rows[2],
      y = STOP + PITCH * index + 30
    const door = marketLayout().door(2)
    const trip = approachBus(tx, 'eth', index, 160, 1, 670, undefined, door)
    const at = (t) => approachPose(trip, t, y, true)
    const origin = at(1)
    assert.equal(origin.y, door.y)
    assert.equal(origin.x, door.x)
    const before = at(1 + trip.duration - 0.0001),
      after = at(1 + trip.duration + 0.0001)
    assert.ok(Math.hypot(before.x - after.x, before.y - after.y) < 0.2)
    assert.ok(Math.abs(after.y - (y + 64)) < 0.1)
    assert.ok(Math.abs(after.scale - before.scale) < 0.01)
    const final = at(trip.finish + 1),
      spot = seat(identity(tx.id), 160)
    assert.equal(final.x, BUS_X + spot.x)
    assert.equal(final.y, y + spot.y)
  }
})
test('promotion uses current position, remains a single boarding trip, and cancels on demotion or source switch', () => {
  const before = snapshot(['a']),
    after = snapshot(['a', 'b'])
  const previous = new Map([['b', { last: { x: 280, y: 311 } }]])
  const advance = (from, to, active = [], t = 1) =>
    incoming(from, to, active, previous, t, 705, 'eth', 116)
  assert.deepEqual(advance(null, after), [])
  const [trip] = advance(before, after)
  assert.equal(trip.rider.id, 'b')
  assert.equal(trip.path.points[0].x, 280)
  assert.equal(trip.path.points[0].y, 311)
  assert.deepEqual(advance(after, after, [trip]), [trip])
  assert.deepEqual(advance(after, before, [trip]), [])
  assert.deepEqual(advance(after, after, [trip], trip.finish + 1), [])
  assert.deepEqual(advance(after, { ...after, pool: { ...pool, source: 'two' } }, [trip]), [])
})

import { riderAt } from '../src/seating.mjs'
import { passengerPixel } from '../src/passengerV1.mjs'
test('cabin hit testing selects the top visible rider, with gaps reserved for bus details', () => {
  const a = '1'.repeat(64),
    b = '2'.repeat(64)
  const spots = [
    { id: a, x: 0, y: 70, diameter: 20 },
    { id: b, x: 6, y: 70, diameter: 20 },
  ]
  const hit = (x, y) => riderAt(spots, x, y, (id, u, v) => passengerPixel(id, 0, u * 32, v * 32))
  assert.equal(hit(4, 70), b)
  assert.equal(hit(0, 70), a)
  assert.equal(hit(14, 70), '')
  assert.equal(hit(0, 36), '')
  assert.equal(hit(-41, 70), '')
})

test('the shop opens before a new walker emerges and stays open across consecutive exits', () => {
  const door = marketLayout().door(0)
  const [trip] = incoming(
    snapshot(),
    snapshot(['a']),
    [],
    new Map(),
    1,
    705,
    'eth',
    116,
    () => door,
  )
  assert.equal(trip.start, 1 + doorLead)
  assert.equal(doorOpening(-doorLead), 0)
  assert.ok(Math.abs(doorOpening(-doorLead / 2) - 0.5) < 1e-6)
  assert.equal(doorOpening(0), 1)
  assert.equal(doorOpening(0.52), 0)
  for (const age of [0, 0.1, 0.2, 0.3, 0.4]) {
    assert.equal(Math.max(doorOpening(age), doorOpening(age - 0.2)), 1)
  }
  const previous = new Map([['a', { last: { x: 211, y: 175 } }]])
  const [outside] = incoming(
    snapshot(),
    snapshot(['a']),
    [],
    previous,
    1,
    705,
    'eth',
    116,
    () => door,
  )
  assert.equal(outside.start, 1)
  assert.equal(outside.path.fromHouse, false)
})

test('a moving block or a change of rank never cuts across a storefront', () => {
  const door = marketLayout(-300).door(3)
  const trip = approachBus(rows[0], 'eth', 2, 100, 0, 800, null, door)
  const at = (t) => approachPose(trip, trip.duration * t, STOP + PITCH, true)
  const inside = at(0.1)
  assert.ok(inside.x > door.x + 10 && inside.x < marketEdge)
  assert.equal(inside.y, door.aisleY)
  const rerouted = approachBus(rows[0], 'eth', 0, 100, 0, 800, inside, null)
  const continued = approachPose(rerouted, 0, STOP, true)
  for (const k of ['x', 'y', 'scale', 'alpha']) assert.equal(continued[k], inside[k])
  const confirmed = boardingPlan(inside, trip.seed, 100, rows[0])
  for (const path of [rerouted.path, confirmed.marketPath]) {
    assert.ok(path.points.every((p) => p.x >= marketEdge || Math.abs(p.y - door.aisleY) < 1e-8))
  }
})

test('a reassignment walks from the old seat through the rear door and into the new front door', () => {
  const before = snapshot(['a', 'b'], ['c']),
    after = snapshot(['a'], ['b', 'c'])
  const [trip] = incoming(before, after, [], new Map(), 0, 800, 'eth', 116)
  const at = (time) => approachPose(trip, time, STOP + PITCH, true, STOP)
  assert.equal(trip.exit.index, 0)
  assert.equal(at(0).x, BUS_X + seat(identity('b'), 2, rows[1], 1).x)
  assert.equal(at(trip.start).y, STOP + 222)
  assert.ok(at(trip.start + trip.duration / 2).x < 337)
  assert.equal(at(trip.start + trip.duration).y, STOP + PITCH + 64)
  assert.equal(at(trip.finish + 1).x, BUS_X + seat(identity('b'), 2, rows[1], 0).x)
  assert.deepEqual(
    incoming(before, { ...after, block: { id: 'new' } }, [], new Map(), 0, 800, 'eth', 116),
    [],
  )
})
