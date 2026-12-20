import { Rectangle, Texture } from 'pixi.js'
import { morphPainter, morphSize } from './tileMorph.mjs'

// Scratch atlas slots belong to this frame only. The number of live
// walkers is bounded by the traffic pool, independent of the roster size.
const side = 8,
  capacity = side * side,
  pitch = morphSize + 2
function page() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side * pitch
  const ctx = canvas.getContext('2d')!
  const sheet = Texture.from(canvas)
  const data = ctx.createImageData(canvas.width, canvas.height)
  const words = new Uint32Array(data.data.buffer)
  const frames = Array.from(
    { length: capacity },
    (_, i) =>
      new Texture({
        source: sheet.source,
        frame: new Rectangle(
          (i % side) * pitch + 1,
          Math.floor(i / side) * pitch + 1,
          morphSize,
          morphSize,
        ),
      }),
  )
  return { ctx, sheet, frames, data, words }
}
export function morphSheet() {
  const pages: ReturnType<typeof page>[] = []
  const paint = morphPainter()
  let used = 0
  return {
    get(id: string, matrix: boolean, tile: { color: string; mix: number; w: number; h: number }) {
      const index = Math.floor(used / capacity)
      const p = pages[index] ?? (pages[index] = page())
      const texture = p.frames[used++ % capacity]
      paint(
        p.words,
        p.data.width,
        texture.frame.y * p.data.width + texture.frame.x,
        id,
        matrix,
        tile.color,
        tile.mix,
        tile.w,
        tile.h,
      )
      return texture
    },
    flush() {
      for (let i = 0; i * capacity < used; i++) {
        const { ctx, data, sheet } = pages[i]
        ctx.putImageData(data, 0, 0)
        sheet.source.update()
      }
      used = 0
    },
    destroy() {
      for (const p of pages) p.sheet.destroy(true)
    },
  }
}
