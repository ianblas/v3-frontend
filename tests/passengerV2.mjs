import { guestExample } from '../characters/examples.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  drawPassenger,
  passengerPixel,
  traits,
  haircuts,
  styles,
  species,
  expressions,
} from '../src/passengerV2.mjs'
import { riderAt } from '../src/seating.mjs'

const hash = '0123456789abcdef'.repeat(4)
function render(id, frame, matrix = false, d = 64) {
  const pixels = new Uint8ClampedArray(d * d * 4)
  drawPassenger(pixels, id, frame, matrix, d, 0, 0, d)
  return pixels
}
test('expressions and shapes are deterministic across chains, cases and prefixes', () => {
  assert.deepEqual(traits(hash), traits('0X' + hash.toUpperCase()))
  const samples = Array.from({ length: 2048 }, (_, i) => traits(i.toString(16).padStart(64, '0')))
  assert.equal(new Set(samples.filter((t) => t.shape < 32).map((t) => t.shape)).size, 32)
  assert.deepEqual(new Set(samples.map((t) => t.expression)), new Set(expressions))
})
test('all 256 bits are visible in the native scarf or backpack from every direction and theme', () => {
  for (const matrix of [false, true])
    for (let f = 0; f < 9; f++) {
      const back = f >= 3 && f < 6
      const read = (id) => {
        const pixels = render(id, f, matrix)
        return Array.from({ length: 64 }, (_, i) => {
          const k =
            4 * (back ? 64 * (50 + (i >> 3)) + 28 + (i % 8) : 64 * (53 + (i >> 4)) + 24 + (i % 16))
          assert.equal(pixels[k + 3], 255)
          return back
            ? pixels.slice(k, k + 3).join(',')
            : ((pixels[k + 1] >> 3) & 3) | (((pixels[k + 2] >> 3) & 3) << 2)
        })
      }
      const colors = read(hash)
      if (back) assert.equal(new Set(colors).size, 16)
      else assert.equal(colors.map((n) => n.toString(16)).join(''), hash)
      for (let k = 0; k < 64; k++) {
        const other = hash.slice(0, k) + (hash[k] === '0' ? '1' : '0') + hash.slice(k + 1)
        assert.notEqual(read(other)[k], colors[k])
      }
    }
})
test('two previously identical front views have different scarves', () => {
  const a = '1976873afba5ddb242640adba4de63c47c7c2577e2859ade6a103411fed66958'
  const b = 'c07ffa5ed9b09d448917714880f618373debe02f7c2a3bd85175e870630857ed'
  assert.notDeepEqual(render(a, 0), render(b, 0))
})
test('small cabin picking matches painted pixels, including cropped edges and overlapping faces', () => {
  const d = 21
  for (let f = 0; f < 9; f++) {
    const pixels = render(hash, f, false, d)
    const crop = new Uint8ClampedArray(pixels.length)
    drawPassenger(crop, hash, f, false, d, -7, -5, d)
    for (let j = 0; j < d; j++)
      for (let i = 0; i < d; i++) {
        assert.equal(
          !!pixels[4 * (j * d + i) + 3],
          passengerPixel(hash, f, (i + 0.5) / d, (j + 0.5) / d),
        )
        assert.equal(
          crop[4 * (j * d + i) + 3],
          i + 7 >= d || j + 5 >= d ? 0 : pixels[4 * ((j + 5) * d + i + 7) + 3],
        )
      }
  }
  const seats = [
    { id: hash, x: 0, y: 77, diameter: 20 },
    { id: '2'.repeat(64), x: 6, y: 77, diameter: 20 },
  ]
  const pick = (x, y) => riderAt(seats, x, y, (id, u, v) => passengerPixel(id, 0, u, v))
  assert.equal(pick(6, 77), seats[1].id)
  assert.equal(pick(-4, 77), hash)
  assert.equal(pick(-41, 77), '')
})

test('all guests including TxStreet Genesis keep their identity and clickable silhouettes in every pose', () => {
  const ids = new Map()
  const counts = Array.from({ length: haircuts.length }, () => [0, 0, 0, 0])
  for (let i = 0; i < 65536; i++) {
    const id = i.toString(16).padStart(64, '0')
    const { shape, variant, finish } = traits(id)
    counts[shape][variant]++
    if (shape >= 32) ids.set(shape * 36 + finish * 4 + variant, id)
  }
  // Every suffix appears once per motif for a fixed finish.
  assert.deepEqual(counts.slice(32), Array(150).fill([1, 1, 1, 1]))
  assert.equal(ids.size, 600)
  for (const [key, id] of ids) {
    const shape = Math.floor(key / 36)
    assert.equal(traits('0x' + id.toUpperCase()).shape, shape)
    for (let f = 0; f < 9; f++) {
      const pixels = render(id, f, false, 21)
      const matrix = render(id, f, true, 21)
      assert.notDeepEqual(matrix, pixels)
      for (let i = 0; i < 441; i++) {
        const hit = passengerPixel(id, f, ((i % 21) + 0.5) / 21, (Math.floor(i / 21) + 0.5) / 21)
        assert.equal(!!pixels[i * 4 + 3], hit)
        assert.equal(!!matrix[i * 4 + 3], hit)
      }
      const native = render(id, f)
      if (f < 3 || f >= 6)
        for (let k = 0; k < 64; k++) {
          const offset = 4 * (64 * (53 + (k >> 4)) + 24 + (k % 16))
          const digit = ((native[offset + 1] >> 3) & 3) | (((native[offset + 2] >> 3) & 3) << 2)
          assert.equal(digit, parseInt(id[k], 16))
        }
    }
  }
})

test('a human face mask cannot replace the striped aquarium in the sprite cache', () => {
  const a = guestExample(15, 3, 0)
  const b = guestExample(15, 3, 0, 91)
  for (let i = 0; i < 256; i++) render(i.toString(16).padStart(64, '0'), 0)
  for (const id of [a, b]) {
    assert.equal(traits(id).shape, 47)
    assert.equal(traits(id).variant, 3)
  }
  for (const size of [21, 64])
    assert.notDeepEqual(render(a, 0, false, size), render(b, 0, false, size))
})

test('all human cuts, accessories, clothes and faces are reachable', () => {
  const rows = Array.from({ length: 8192 }, (_, i) =>
    traits(i.toString(16).padStart(64, '0')),
  ).filter((t) => t.shape < 32)
  assert.equal(styles.length, 288)
  assert.equal(species.length, 150)
  for (const [key, n] of [
    ['cut', 288],
    ['accessory', 73],
    ['outfit', 32],
    ['expression', 72],
    ['gait', 12],
    ['hair', 144],
    ['skin', 84],
    ['coat', 256],
  ])
    assert.equal(new Set(rows.map((t) => t[key])).size, n, key)
})

test('group dimming only changes seat alpha and never poisons the sprite cache', () => {
  for (const matrix of [true, false])
    for (const d of [12, 23, 64, 76]) {
      const original = render(hash, 0, matrix, d)
      const muted = new Uint8ClampedArray(original.length)
      drawPassenger(muted, hash, 0, matrix, d, 0, 0, d, 82)
      for (let i = 0; i < muted.length; i++) {
        if (i % 4 === 3) assert.ok(Math.abs(muted[i] - (original[i] * 82) / 255) <= 1)
        else assert.equal(muted[i], original[i])
      }
      assert.deepEqual(render(hash, 0, matrix, d), original)
    }
})
