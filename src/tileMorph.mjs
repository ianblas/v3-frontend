import { drawPassenger } from './passengerV3.mjs'
import { smooth } from './fleet.mjs'

export const morphSize = 36
export const cabinDiameter = 14

export function walkingDiameter(diameter, progress) {
  const entry = Math.min(27, diameter)
  return entry + (Math.min(entry, cabinDiameter) - entry) * smooth(progress / 0.25)
}
export function portraitSize(w, h) {
  const pixels = Math.min(cabinDiameter * 3, Math.floor(Math.min(w, h) * 2.65))
  return pixels >= 17 ? pixels : 0
}

// Move the occupied ends of each scanline toward the rectangle, leaving
// a smaller version of the same character in cells with room for one.
// Never read back from a rendered canvas or blend two translucent images.
export function morphPainter() {
  const n = morphSize
  const source = new Uint8ClampedArray(n * n * 4)
  const pixels = new Uint32Array(source.buffer)
  const rgba = new Uint8ClampedArray(4)
  const ink = new Uint32Array(rgba.buffer)
  return function paint(out, stride, offset, id, matrix, color, t, w, h) {
    pixels.fill(0)
    drawPassenger(source, id, 0, matrix, n, 0, 0, n)
    const rgb = parseInt(color.slice(1), 16)
    rgba[0] = rgb >>> 16
    rgba[1] = (rgb >>> 8) & 255
    rgba[2] = rgb & 255
    rgba[3] = 255
    const d = portraitSize(w, h) / 3
    const fw = cabinDiameter + (w - cabinDiameter) * t
    const fh = cabinDiameter + (h - cabinDiameter) * t
    const face = cabinDiameter + (d - cabinDiameter) * t
    const sx = face ? fw / face : 0,
      sy = face ? fh / face : 0
    for (let y = 0; y < n; y++) {
      const at = offset + y * stride
      const row = y * n
      let lo = 0,
        hi = n - 1
      while (lo < n && !pixels[row + lo]) lo++
      while (hi >= 0 && !pixels[row + hi]) hi--
      out.fill(0, at, at + n)
      if (t === 0) {
        for (let x = lo; x <= hi; x++) out[at + x] = pixels[row + x]
        continue
      }
      if (lo === n) lo = hi = n / 2
      const left = Math.round(lo * (1 - t)),
        right = n - Math.round((n - 1 - hi) * (1 - t))
      out.fill(ink[0], at + left, at + right)
      if (!face) continue
      const v = Math.floor((y + 0.5 - n / 2) * sy + n / 2)
      if (v < 0 || v >= n) continue
      for (let x = left; x < right; x++) {
        const u = Math.floor((x + 0.5 - n / 2) * sx + n / 2)
        if (u >= 0 && u < n && pixels[v * n + u]) out[at + x] = pixels[v * n + u]
      }
    }
  }
}
