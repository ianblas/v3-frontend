import { passengerBorder } from './outlines'
import { Rectangle, Texture } from 'pixi.js'
import { paintPassenger, traits, isabella } from './passengerV3.mjs'

// Allocate only for visible walkers. One turn uploads at most one 4 × 4
// page, and neither foot movement nor breathing touches these textures.
const tile = 96
const side = 4
const capacity = side * side
function page() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = tile * side
  const ctx = canvas.getContext('2d')!
  const sheet = Texture.from(canvas)
  const slots = Array.from({ length: capacity }, (_, i) => ({
    texture: new Texture({
      source: sheet.source,
      frame: new Rectangle((i % side) * tile, Math.floor(i / side) * tile, tile, tile),
    }),
    id: '',
    frame: -1,
    matrix: false,
    feet: false,
    shoe: 0,
    gait: 0,
  }))
  return { ctx, sheet, slots }
}

export function walkingSheet(privacy = false) {
  const borders = new Map<HTMLCanvasElement, Texture>()
  const visibleBorders = new Set<HTMLCanvasElement>()
  function border(id: string, frame: number, seated = false) {
    const canvas = passengerBorder(privacy ? isabella : id, frame - (frame % 3), seated)
    visibleBorders.add(canvas)
    let texture = borders.get(canvas)
    if (!texture) {
      texture = Texture.from(canvas, true)
      borders.set(canvas, texture)
    }
    return texture
  }
  const pages: ReturnType<typeof page>[] = []
  const dirty = new Set<Texture>()
  const canvas = document.createElement('canvas')
  canvas.width = 36
  canvas.height = 18
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.ellipse(18, 9, 17, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  const shoe = Texture.from(canvas)
  function get(i: number, id: string, pose: number, matrix: boolean, feet = false) {
    // Every XMR walker shares the same costume. Cache by direction, or by step when shoes are baked in.
    if (privacy) i = feet ? 3 + pose : Math.floor(pose / 3)
    const index = Math.floor(i / capacity)
    const { ctx, sheet, slots } = pages[index] ?? (pages[index] = page())
    const s = slots[i % capacity]
    if (privacy) id = isabella
    const frame = privacy && feet ? pose : pose - (pose % 3)
    if (s.id !== id || s.frame !== frame || s.matrix !== matrix || s.feet !== feet) {
      const { x, y } = s.texture.frame
      ctx.setTransform(tile / 64, 0, 0, tile / 64, x, y)
      ctx.clearRect(0, 0, 64, 64)
      const look = traits(id)
      s.shoe = paintPassenger(ctx, id, frame, matrix, feet, look)
      s.feet = feet
      s.gait = look.gait
      s.id = id
      s.frame = frame
      s.matrix = matrix
      dirty.add(sheet)
    }
    return s
  }
  return {
    get,
    border,
    shoe,
    flush() {
      // A texture can still be bound to a visible sprite on this frame.
      if (borders.size > 192)
        for (const [mask, texture] of borders) {
          if (visibleBorders.has(mask)) continue
          borders.delete(mask)
          texture.destroy(true)
          if (borders.size <= 128) break
        }
      visibleBorders.clear()
      for (const sheet of dirty) sheet.source.update()
      dirty.clear()
    },
    destroy() {
      pages.forEach((p) => p.sheet.destroy(true))
      for (const t of borders.values()) t.destroy(true)
      shoe.destroy(true)
    },
  }
}
