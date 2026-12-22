// Gallery, inspectors, street textures and seat masks use the same cast.
export * from '../characters/edition2.mjs'

// The shared costume is a rendering key only. Transaction IDs still drive
// the seats, selection, confirmation, motion and inspection.
import * as cast from '../characters/edition2.mjs'
export const isabella = 'monero/isabella'
let loading
const frames = []
export function prepareIsabella() {
  if (!loading)
    loading = Promise.all(
      Array.from({ length: 9 }, async (_, i) => {
        const img = new Image()
        img.src = '/art/xmr/isabella-' + i + '.png'
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 64
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        frames[i] = { img, pixels: g.getImageData(0, 0, 64, 64).data }
      }),
    ).catch((e) => {
      loading = undefined
      throw e
    })
  return loading
}
export function paintPassenger(g, id, frame = 0, matrix = false, feet = true, look) {
  if (id !== isabella) return cast.paintPassenger(g, id, frame, matrix, feet, look)
  if (frames[frame]) {
    g.save()
    if (matrix) g.filter = 'grayscale(1) sepia(1) hue-rotate(95deg)'
    g.drawImage(frames[frame].img, 0, 0)
    g.restore()
  }
  return 0x303035
}
export function drawPassenger(
  buffer,
  id,
  frame = 0,
  matrix = false,
  stride = 64,
  left = 0,
  top = 0,
  d = 64,
  alpha = 255,
) {
  if (id !== isabella)
    return cast.drawPassenger(buffer, id, frame, matrix, stride, left, top, d, alpha)
  const pixels = frames[frame]?.pixels
  if (!pixels) return
  for (let y = 0; y < d; y++)
    for (let x = 0; x < d; x++) {
      const j = (Math.floor((y * 64) / d) * 64 + Math.floor((x * 64) / d)) * 4
      if (!pixels[j + 3]) continue
      const i = ((top + y) * stride + left + x) * 4
      buffer[i] = matrix ? 0 : pixels[j]
      buffer[i + 1] = matrix ? pixels[j] : pixels[j + 1]
      buffer[i + 2] = pixels[j + 2]
      buffer[i + 3] = (pixels[j + 3] * alpha) / 255
    }
}
export function passengerPixel(id, frame, x, y) {
  if (id !== isabella) return cast.passengerPixel(id, frame, x, y)
  return (
    x >= 0 &&
    x < 1 &&
    y >= 0 &&
    y < 1 &&
    !!frames[frame]?.pixels[(Math.floor(y * 64) * 64 + Math.floor(x * 64)) * 4 + 3]
  )
}
