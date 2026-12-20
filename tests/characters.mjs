import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as cast from '../characters/index.mjs'
import { guestExample } from '../characters/examples.mjs'
import { traits, paintPassenger, drawPassenger } from '../src/passengerV2.mjs'

function commands() {
  let log = ''
  const context = new Proxy(
    {},
    {
      get:
        (_, name) =>
        (...args) => {
          log += name + '(' + args.join(',') + ')'
        },
      set: (_, name, value) => {
        if (!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Missing paint ' + value)
        log += value
        return true
      },
    },
  )
  return { context, read: () => log }
}

test('v1 catalog has distinct front art and unique swatches', () => {
  assert.equal(cast.version, 1)
  assert.equal(cast.traits, traits)
  for (const list of Object.values(cast.palettes)) assert.equal(new Set(list).size, list.length)
  const id = '1'.repeat(64)
  for (const [key, list] of [
    ['expressionIndex', cast.expressions],
    ['cut', cast.styles],
    ['accessory', cast.extras],
    ['outfit', cast.outfits],
  ]) {
    const seen = new Set()
    for (const [i, name] of list.entries()) {
      const t = {
        ...traits(id),
        cut: 0,
        shape: 0,
        accessory: 0,
        outfit: 0,
        expressionIndex: 0,
        [key]: i,
      }
      if (key === 'cut') t.shape = i % 32
      const g = commands()
      paintPassenger(g.context, id, 0, false, true, t)
      assert.ok(!seen.has(g.read()), name)
      seen.add(g.read())
    }
  }
})
test('every rare example resolves to its published species, pattern and finish', () => {
  const names = new Set(cast.species)
  assert.equal(names.size, 150)
  for (let i = 0; i < 150; i++)
    for (let v = 0; v < 4; v++)
      for (let f = 0; f < 9; f++) {
        const t = traits(guestExample(i, v, f))
        assert.deepEqual([t.shape - 32, t.variant, t.finish], [i, v, f])
      }
})
test('v1 reference traits, native pixels and inspector paths stay fixed', () => {
  const digest = createHash('sha256')
  digest.update(
    JSON.stringify([
      cast.styles,
      cast.species,
      cast.expressions,
      cast.outfits,
      cast.extras,
      cast.finishes,
      cast.gaits,
      cast.palettes,
    ]),
  )
  const samples = Array.from({ length: 4096 }, (_, i) => i.toString(16).padStart(64, '0'))
  for (let i = 0; i < 150; i++)
    for (let v = 0; v < 4; v++) samples.push(guestExample(i, v, (i + v) % 9))
  const pixels = new Uint8ClampedArray(64 * 64 * 4)
  for (const [i, id] of samples.entries()) {
    const pose = [0, 3, 6][i % 3],
      g = commands()
    digest.update(JSON.stringify(traits(id)))
    pixels.fill(0)
    drawPassenger(pixels, id, pose)
    digest.update(pixels)
    paintPassenger(g.context, id, pose)
    digest.update(g.read())
  }
  assert.equal(
    digest.digest('hex'),
    '0646e12b19df14dcc1af7afe326d2b3a56ce1f8ced1768838bbc8bccbeef1b9e',
  )
})
test('packed small seats match cold renders after clipping, size or theme changes', () => {
  const id = '3'.repeat(64)
  for (const d of [6, 8, 16, 7, 20])
    for (const matrix of [false, true]) {
      function draw() {
        const a = new Uint8ClampedArray(d * d * 4)
        drawPassenger(a, id, 0, matrix, d, -1, 1, d)
        return a
      }
      const cold = draw()
      assert.deepEqual(draw(), cold)
      assert.deepEqual(draw(), cold)
    }
})
