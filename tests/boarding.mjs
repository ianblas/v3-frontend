import test from 'node:test'
import assert from 'node:assert/strict'
import { boardingPlan, cabinPose, seat, cabinBounds, BUS_X } from '../src/boarding.mjs'
import { doorScale, boardFrom, fleet, STOP } from '../src/fleet.mjs'
import { identity, footsteps } from '../src/crowd.mjs'

test('street and cabin agree at the threshold on position, scale, opacity and stride', () => {
  for (let i = 0; i < 116; i++) {
    const start = { x: 136 + i, y: 139 + 3 * i },
      seed = identity(String(i))
    const plan = boardingPlan(start, seed, 116)
    const door = boardFrom(start.x, start.y, plan.enter, seed, 0, 29)
    const entry = cabinPose(plan, 0, STOP, 29, true)
    assert.equal(entry.x, door.x)
    assert.equal(entry.y, door.y)
    assert.equal(entry.scale, door.scale)
    assert.equal(entry.alpha, 1)
    assert.equal(door.alpha, 1)
    assert.equal(entry.frame, footsteps(door.dx, door.dy, door.distance, seed, true).frame)
    assert.equal(entry.flip, true)
  }
})
test('walkers settle at their cached positions and travel with the departing bus', () => {
  for (const count of [1, 30, 300, 5000])
    for (let i = 0; i < Math.min(count, 116); i++) {
      const seed = identity('tx-' + i)
      const plan = boardingPlan({ x: 220, y: 264 }, seed, count)
      const spot = seat(seed, count)
      for (let j = 0; j <= 30; j++) {
        const pose = cabinPose(plan, (plan.duration * j) / 30, STOP, 28, true)
        assert.ok(pose.x >= 370 && pose.x <= BUS_X + cabinBounds.halfWidth)
        assert.ok(pose.y >= STOP + cabinBounds.top && pose.y <= STOP + cabinBounds.bottom)
        assert.equal(pose.alpha, 1)
      }
      for (const age of [plan.duration, 1.65]) {
        const bus = fleet(age)
        const p = cabinPose(plan, age, bus.leaving, 28, false)
        assert.ok(bus.departing)
        assert.equal(p.x, 419 + spot.x)
        assert.equal(p.y, bus.leaving + spot.y)
        assert.equal(p.scale, spot.diameter / 28)
        assert.equal(p.frame, 0)
      }
    }
})

test('dense rosters reach every interior wall while keeping transaction centers inside', () => {
  for (const n of [66, 146, 5000]) {
    const spots = Array.from({ length: n }, (_, i) =>
      seat(identity('test-' + i), n, { gas: 21000 }, i),
    )
    const { halfWidth, top, bottom } = cabinBounds
    assert.ok(spots.every((p) => Math.abs(p.x) < halfWidth && p.y > top && p.y < bottom))
    for (const distance of [
      (p) => halfWidth - p.x,
      (p) => halfWidth + p.x,
      (p) => p.y - top,
      (p) => bottom - p.y,
    ]) {
      assert.ok(spots.some((p) => distance(p) < p.diameter * 0.42))
    }
  }
})

test('both doors fit the rider to the opening without shrinking small riders', () => {
  for (const diameter of [18, 27, 29, 34, 42, 60]) {
    assert.equal(doorScale(diameter, 310), 1)
    assert.ok(Math.abs(diameter * doorScale(diameter) - Math.min(27, diameter)) < 1e-8)
  }
})

import { doorHalfSpan, threshold } from '../src/streetLayout.mjs'
test('large riders clear both sliding panels across the entire step', () => {
  for (const y of [105, 340, 890]) {
    const duration = boardFrom(255, y, 0, 41, 1, 60).duration
    for (let i = 0; i <= 100; i++) {
      const p = boardFrom(255, y, (duration * i) / 100, 41, 1, 60)
      if (p.x >= threshold - 13)
        assert.ok(doorHalfSpan - Math.abs(p.y - STOP - 64) - 30 * p.scale >= 10)
    }
  }
})

import { confirmationEntrances } from '../src/boarding.mjs'
test('confirmation entrances exclude existing passengers, respect pins and keep block ranks', () => {
  const rows = Array.from({ length: 320 }, (_, i) => ({
    id: String(i),
    fee: 0.02,
    gas: 21000,
    from: 'sender' + i,
    to: 'app',
  }))
  const block = { rows, baseFee: 0.01 }
  const previous = ['0', '10', '20']
  const origin = (row) =>
    row.id === '319' ? { x: -50, y: 180, aisleY: 197 } : { x: 75, y: 800, aisleY: 817 }
  const plans = confirmationEntrances(block, previous, ['10', 'sender4', '319'], 116, origin)
  assert.equal(plans.length, 24)
  assert.equal(new Set(plans.map((p) => p.walker.rider.id)).size, 24)
  assert.equal(plans[0].walker.rider, rows[319])
  assert.equal(plans[1].walker.rider, rows[4])
  assert.ok(plans[0].plan.marketPath.fromHouse)
  assert.equal(plans[1].plan.marketPath, undefined)
  for (const { walker, plan, delay, atConfirmation } of plans) {
    assert.equal(atConfirmation, true)
    assert.ok(!previous.includes(walker.rider.id))
    assert.deepEqual(
      plan.end,
      seat(walker.seed, rows.length, walker.rider, Number(walker.rider.id)),
    )
    assert.ok(delay + plan.enter < 3.5)
  }
  assert.equal(
    confirmationEntrances(block, [], ['319', 'app'], 1, origin)[0].walker.rider,
    rows[319],
  )
  assert.deepEqual(confirmationEntrances(block, [], [], 0, origin), [])
  assert.deepEqual(
    confirmationEntrances(
      block,
      rows.map((t) => t.id),
      [],
      28,
      origin,
    ),
    [],
  )
  assert.equal(block.rows.length, 320)
  assert.deepEqual(previous, ['0', '10', '20'])
})
