// Run explicitly with node scripts/appearance-audit.mjs --audit [count].
// Compare actual pixels, including clothing hidden by hairstyles. Never
// infer identity from a face. The backpack is tested separately.
import { drawPassenger } from '../src/passengerV3.mjs'
if (process.argv[2] === '--audit') {
  const count = Number(process.argv[3] || 100000)
  const seen = new Map()
  let state = 3226987
  function nextID() {
    let id = ''
    for (let i = 0; i < 8; i++) {
      state ^= state << 13
      state ^= state >>> 17
      state ^= state << 5
      id += (state >>> 0).toString(16).padStart(8, '0')
    }
    return id
  }
  const raster = new Uint8ClampedArray(64 * 64 * 4)
  const sample = new Uint8ClampedArray(raster.length)
  let repeated = 0
  for (let i = 0; i < count; i++) {
    const id = nextID()
    raster.fill(0)
    drawPassenger(raster, id)
    // Only use the rolling sum as a bucket. Compare all RGBA bytes on a hit.
    let key = 0
    for (let j = 0; j < raster.length; j++) key = (Math.imul(key, 31) + raster[j]) | 0
    const group = seen.get(key)
    if (!group) seen.set(key, [id])
    else {
      const match = group.find((prev) => {
        sample.fill(0)
        drawPassenger(sample, prev)
        return sample.every((b, j) => b === raster[j])
      })
      if (match) {
        if (!repeated) console.log('First duplicate fronts', match, id)
        repeated++
      } else group.push(id)
    }
  }
  console.log({ count, repeated, unique: count - repeated })
}
