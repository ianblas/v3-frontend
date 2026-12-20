import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canonicalID, drawPassenger, signature, traits, version } from '../src/passengerV1.mjs'

const id = '0123456789abcdef'.repeat(4)
function frame(hash, pose = 0, matrix = false) {
  const image = new Uint8ClampedArray(4096)
  drawPassenger(image, hash, pose, matrix)
  return image
}
test('passenger v1 is portable across hex spelling and independent of creation order', () => {
  assert.equal(version, 1)
  const alt = '0X' + id.toUpperCase()
  assert.equal(canonicalID(alt), id)
  assert.deepEqual(traits(alt), {
    shape: 14,
    hair: 15,
    skin: 13,
    shirt: 6,
    pants: 5,
    trim: 7,
    shoes: 11,
    detail: 0,
  })
  for (const [pose, expected] of [
    [0, 405436694],
    [3, 398687717],
    [6, 372786912],
  ]) {
    const pixels = frame(id, pose)
    frame('f'.repeat(64), pose)
    assert.deepEqual(pixels, frame(alt, pose))
    assert.equal(
      pixels.reduce((n, v, i) => n + v * (i + 1), 0),
      expected,
    )
  }
  assert.equal(signature('overflow:2'), null)
})
test('the 16×16 card and 8×8 backpack retain the full displayed transaction ID', () => {
  const bits = signature(id)
  assert.equal(bits.length, 256)
  assert.equal(
    BigInt('0b' + bits)
      .toString(16)
      .padStart(64, '0'),
    id,
  )
  for (const matrix of [false, true]) {
    const pixels = frame(id, 3, matrix)
    function patch(image, i) {
      const offset = ((16 + (i >> 3)) * 32 + 12 + (i % 8)) * 4
      return image.slice(offset, offset + 4).join()
    }
    const palette = Array.from({ length: 16 }, (_, i) => patch(pixels, i))
    assert.equal(new Set(palette).size, 16)
    for (let i = 0; i < 64; i++) {
      const changed = id.slice(0, i) + (id[i] === '0' ? 'f' : '0') + id.slice(i + 1)
      const turn = frame(changed, 3 + (i % 3), matrix)
      const recovered = Array.from({ length: 64 }, (_, j) =>
        palette.indexOf(patch(turn, j)).toString(16),
      ).join('')
      assert.equal(recovered, changed)
    }
  }
})
