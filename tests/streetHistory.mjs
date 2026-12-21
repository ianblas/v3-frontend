import { test } from 'node:test'
import assert from 'node:assert/strict'
import { historyScroll } from '../src/historyScroll.mjs'
import { sidewalk, overflowRange, overflowStop } from '../src/crowd.mjs'
import { loadWorkspace } from '../src/workspace.mjs'

test('scroll inertia stops at live until the next deliberate wheel or touch gesture', () => {
  const scroll = historyScroll(334, 121)
  assert.equal(scroll(200, -440, 1, 0), 0)
  for (const t of [10, 20, 40, 60]) assert.equal(scroll(0, -130, 1, t), 0)
  assert.equal(scroll(0, -120, 1, 410), 0)
  assert.equal(scroll(0, -120, 1, 690), -455)
  assert.equal(scroll(-455, 510, 1, 800), 0)
  assert.equal(scroll(0, -60, 1, 810, true), 0)
  assert.equal(scroll(0, -35, 1, 830), -455)
})
test('virtualized sidewalk includes every visible stop while bounding active sprites', () => {
  const stops = sidewalk(257)
  for (let y = 0; y < 18000; y += 173) {
    const { first, count } = overflowRange(stops, 2884, y, 760)
    assert.ok(count < 190 && first >= 0 && first + count <= 2884)
    for (let i = 0; i < 2884; i++) {
      const p = overflowStop(stops, i)
      if (p.y >= y - 32 && p.y < y + 792) assert.ok(i >= first && i < first + count)
    }
  }
})
test('data windows keep separate chain, panel, label and minimized state', () => {
  const keys = ['eth:data:Stats', 'eth:data:Charts', 'btc:data:Stats', 'ltc:data:Median_fee']
  const { windows } = loadWorkspace(() =>
    JSON.stringify({ windows: keys.map((key) => ({ key, minimized: true, name: 'Mine' })) }),
  )
  assert.deepEqual(
    windows.map((w) => w.key),
    keys,
  )
  assert.equal(windows[3].target.data, 'Median_fee')
  assert.ok(windows.every((w) => w.minimized && w.name === 'Mine'))
})

import {
  parkingPose,
  handoff,
  depotLimit,
  entryDistance,
  bayPitch,
  historyProgress,
  crossingPulse,
  finishY,
} from '../src/depotLayout.mjs'
import { fleet, overBus, STOP, confirmedTrim } from '../src/fleet.mjs'

test('a stationary pointer stays on the painted block through confirmation and depot handoff', () => {
  const pointer = STOP + 70
  const block = { used: 40, limit: 100 }
  assert.ok(overBus(pointer, STOP))
  for (const age of [0, 0.15, 0.4, 0.75]) {
    const pose = fleet(age)
    assert.ok(overBus(pointer, pose.leaving, confirmedTrim(block, age)))
    assert.ok(!overBus(pointer, pose.front))
  }
  const top = fleet(handoff).leaving
  const trim = confirmedTrim(block)
  assert.ok(overBus(pointer, top, trim))
  assert.ok(overBus(pointer, parkingPose(0, 0).y - 142, trim))
  assert.ok(!overBus(pointer, parkingPose(0, 0.5).y - 142, trim))
  assert.ok(overBus(top + 60, parkingPose(0, 0).y - 142, trim))
  assert.ok(!overBus(top + 291 - trim, top, trim))
  assert.ok(!overBus(-Infinity, top))
  assert.ok(overBus(pointer, fleet(3).front))
})
import { busCenter } from '../src/streetLayout.mjs'

test('confirmed road hands off at full size and always leaves space between buses', () => {
  const start = parkingPose(0, 0)
  assert.equal(start.y, fleet(handoff).leaving + 142)
  assert.equal(start.scale, 1)
  assert.equal(parkingPose(2, 1).scale, 1)
  for (let i = 0; i < 11; i++) {
    assert.deepEqual(parkingPose(i, 1), parkingPose(i + 1, 0))
    let last = parkingPose(i, 0)
    for (let n = 0; n <= 100; n++) {
      const a = parkingPose(i, n / 100),
        b = parkingPose(i + 1, n / 100)
      assert.equal(a.x, busCenter)
      assert.ok(a.y <= last.y && a.scale === 1)
      assert.ok(a.y - 150 * a.scale > b.y + 150 * b.scale)
      last = a
    }
  }
  assert.equal(depotLimit([]), 0)
  assert.equal(depotLimit(Array(12)), entryDistance + 11 * bayPitch)
})

test('the crossing lights up once, after the bumper passes, clear of the live convoy', () => {
  let pulses = 0,
    active = false
  for (let frame = 0; frame <= 240; frame++) {
    const age = handoff + frame / 100
    const p = historyProgress(age)
    const first = parkingPose(0, p)
    assert.ok(first.y + 155 < fleet(age).front - 7)
    const phase = crossingPulse(p)
    const on = phase > 0 && phase < 1
    if (on) assert.ok(first.y - 149 < finishY)
    if (on && !active) pulses++
    active = on
  }
  assert.equal(pulses, 1)
  assert.equal(crossingPulse(1), 0)
})

import { laneScroll } from '../src/laneScroll.mjs'

test('link shares the full road including any shorter or empty street, then releases each camera', () => {
  const pair = laneScroll(),
    a = pair.lane(0),
    b = pair.lane(1)
  a.bounds(0, 0)
  b.bounds(-1100, 5000)
  b.move(140)
  pair.link(true)
  assert.equal(a.y, 140)
  assert.equal(a.max, 5000)
  assert.equal(a.scrollable, true)
  a.scroll(950, 0.5, 100)
  assert.equal(b.y, 2040)
  a.bounds(-511, 100)
  assert.equal(a.y, b.y)
  b.scroll(-2400, 1, 150)
  assert.equal(a.y, 0)
  a.scroll(-120, 1, 550)
  b.scroll(-120, 1, 680)
  assert.equal(a.y, -entryDistance)
  assert.equal(b.y, a.y)
  b.move(-1300)
  assert.equal(a.y, -1100)
  pair.link(false)
  assert.equal(a.y, -511)
  a.move(0)
  assert.equal(b.y, -1100)
  pair.link(true)
  assert.equal(b.y, 0)
  a.detach()
  assert.equal(b.max, 5000)
})
