import assert from 'node:assert/strict'
import test from 'node:test'
import { guestExample } from '../characters/examples.mjs'
import { traits as original } from '../characters/index.mjs'
import {
  species,
  styles,
  traits,
  drawPassenger,
  paintPassenger,
  passengerPixel,
} from '../src/passengerV3.mjs'

// Compare paths without their inks. A color swap alone cannot distinguish
// a silhouette or a motif. The hash scarf is identical for the hat test.
function geometry(id, features, frame = 0) {
  const path = []
  const record = (...coords) => path.push(coords)
  const ctx = {
    fill() {},
    beginPath() {},
    fillRect: record,
    ellipse: record,
    moveTo: record,
    lineTo: record,
    closePath() {},
    save() {},
    restore() {},
    clip() {},
  }
  paintPassenger(ctx, id, frame, false, true, features)
  return JSON.stringify(path)
}

test('every rare ticket has four distinct front drawings and retains its hash mapping', () => {
  assert.equal(new Set(species).size, 150)
  for (const [i, name] of species.entries()) {
    const drawings = new Set()
    for (let v = 0; v < 4; v++) {
      const id = guestExample(i, v, 0)
      assert.deepEqual(traits(id), original(id))
      assert.equal(traits(id).shape, i + 32)
      drawings.add(geometry(id))
    }
    assert.equal(drawings.size, 4, name)
  }
})

test('rare outlines are distinct at portrait and cabin sizes', () => {
  for (const d of [64, 24]) {
    const seen = new Map()
    for (const [i, name] of species.entries()) {
      const pixels = new Uint8ClampedArray(d * d * 4)
      drawPassenger(pixels, guestExample(i, 0, 0), 0, false, d, 0, 0, d)
      const outline = pixels.filter((_, k) => k % 4 === 3).join(',')
      assert.ok(!seen.has(outline), name + ' and ' + seen.get(outline) + ' at ' + d)
      seen.set(outline, name)
    }
  }
})
test('cabin hit tests use the current rare art in every direction', () => {
  const d = 24
  for (const i of [8, 21, 26, 55, 91, 111, 148]) {
    const id = guestExample(i, i % 4, 0)
    for (let frame = 0; frame < 9; frame++) {
      const pixels = new Uint8ClampedArray(d * d * 4)
      drawPassenger(pixels, id, frame, false, d, 0, 0, d)
      for (let y = 0; y < d; y++)
        for (let x = 0; x < d; x++)
          assert.equal(
            passengerPixel(id, frame, (x + 0.5) / d, (y + 0.5) / d),
            !!pixels[(y * d + x) * 4 + 3],
          )
    }
  }
})
test('regular looks have distinct paths even with the same palette and facial features', () => {
  const id = '4'.repeat(64)
  const drawings = new Map()
  assert.equal(styles.length, 288)
  for (const [cut, name] of styles.entries()) {
    const t = { ...traits(id), cut, shape: cut % 32, accessory: 0, outfit: 0, expressionIndex: 0 }
    const key = geometry(id, t)
    assert.ok(!drawings.has(key), name + ' and ' + drawings.get(key))
    drawings.set(key, name)
    for (const frame of [3, 6]) assert.ok(geometry(id, t, frame).length > 10)
  }
})
