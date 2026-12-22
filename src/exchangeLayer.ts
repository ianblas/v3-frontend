import { Container, Sprite, Texture } from 'pixi.js'
import { exchangePose } from './blockExchange.mjs'
import { walkingSheet } from './boulevardPeople'
import { drawPassenger, isabella } from './passengerV3.mjs'
import { footsteps } from './crowd.mjs'
import { POOL } from './motion.mjs'
import type { morphSheet } from './morphSheet'
import type { Tile } from './cabinTiles'
import type { Transaction } from './live'
import type { traffic } from './traffic'

// A busy BTC block may displace thousands of known transactions at once.
// Keep every trajectory but composite dense crowds into one clipped bitmap.
// The detailed slots stay assigned to their IDs for the entire crossing.
export function exchangeLayer(
  parent: Container,
  pick: (id: string) => void,
  morphs: ReturnType<typeof morphSheet>,
  privacy = false,
) {
  const layer = new Container()
  parent.addChild(layer)
  const sheet = walkingSheet(privacy)
  type Hit = { id: string; to?: number; rider: Transaction; x: number; y: number; size: number }
  const sprites: Sprite[] = []
  const hits: Hit[] = []
  const denseHits: Hit[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  let image: ImageData | undefined
  let batch: Sprite | undefined
  let pressed = ''
  function at(x: number, y: number) {
    for (const list of [hits, denseHits])
      for (let i = list.length - 1; i >= 0; i--) {
        const h = list[i]
        if (Math.abs(h.x - x) < h.size / 2 && Math.abs(h.y - y) < h.size / 2) return h
      }
  }
  layer.eventMode = 'static'
  layer.hitArea = { contains: (x, y) => !!at(x, y) }
  layer.cursor = 'pointer'
  layer.on('pointerdown', (e) => {
    const p = e.getLocalPosition(layer)
    const h = at(p.x, p.y)
    pressed = h ? (h.to === -1 ? 'confirmed:' : '') + h.id : ''
  })
  layer.on('pointertap', () => {
    if (pressed) pick(pressed)
    pressed = ''
  })
  let previous: Map<string, unknown> | undefined
  function draw(
    moves: ReturnType<typeof traffic>['changing'],
    time: number,
    top: number,
    height: number,
    front: (index: number) => number,
    lookup: (index: number, id: string) => Tile | undefined,
    matrix: boolean,
    opacity: (row: Transaction) => number,
  ) {
    hits.length = denseHits.length = 0
    layer.visible = moves.size > 0
    if (!layer.visible) return
    if (moves !== previous) {
      previous = moves
      let k = 0
      for (const pinned of [true, false])
        for (const m of moves.values()) if (m.pinned === pinned) m.slot = k++
    }
    for (const s of sprites) if (s) s.visible = false
    if (batch) batch.visible = false
    const left = 96,
      width = 400
    for (const m of moves.values()) {
      const p = exchangePose(m, time, front, lookup)
      if (!p || p.y < top - 80 || p.y > top + height + 80 || p.alpha <= 0) continue
      const { x, y, diameter, mix } = p
      const alpha = p.alpha * opacity(m.rider)
      const w = diameter * (1 - mix) + (mix && 'w' in p ? Math.max(0.5, p.w - 0.5) * mix : 0)
      const h = diameter * (1 - mix) + (mix && 'h' in p ? Math.max(0.5, p.h - 0.5) * mix : 0)
      if (m.slot < POOL) {
        let s = sprites[m.slot]
        if (!s) {
          s = sprites[m.slot] = new Sprite()
          s.anchor.set(0.5)
          s.eventMode = 'none'
          layer.addChild(s)
        }
        const gait = footsteps(p.dx, p.dy, p.distance, m.seed, true)
        s.visible = true
        s.alpha = alpha
        s.position.set(x, y - (mix ? 0 : gait.lift * 0.6))
        s.texture =
          mix && 'color' in p
            ? morphs.get(privacy ? isabella : m.id, matrix, p)
            : sheet.get(m.slot, m.id, gait.frame, matrix, true).texture
        s.scale.set((w / s.texture.width) * (gait.flip && !mix ? -1 : 1), h / s.texture.height)
        s.rotation = mix ? 0 : gait.lean
      } else {
        if (!batch?.visible) {
          const rows = Math.ceil(height) + 4
          if (!image || image.height !== rows) {
            batch?.destroy({ texture: true, textureSource: true })
            canvas.width = width
            canvas.height = rows
            image = ctx.createImageData(width, rows)
            batch = new Sprite(Texture.from(canvas, true))
            batch.eventMode = 'none'
            layer.addChildAt(batch, 0)
          }
          image.data.fill(0)
          batch!.position.set(left, top - 2)
          batch!.visible = true
        }
        const d = Math.max(2, Math.min(16, Math.round(Math.min(w, h))))
        drawPassenger(
          image!.data,
          privacy ? isabella : m.id,
          0,
          matrix,
          width,
          Math.round(x - left - d / 2),
          Math.round(y - top + 2 - d / 2),
          d,
          Math.round(255 * alpha),
        )
      }
      if (alpha > 0.3) {
        const detailed = m.slot < POOL
        const size = Math.min(w, h, detailed ? Infinity : 16)
        ;(detailed ? hits : denseHits).push({ id: m.id, to: m.to, rider: m.rider, x, y, size })
      }
    }
    if (batch?.visible) {
      ctx.putImageData(image!, 0, 0)
      batch.texture.source.update()
    }
    sheet.flush()
  }
  return {
    draw,
    at,
    find: (id: string) => hits.find((h) => h.id === id) ?? denseHits.find((h) => h.id === id),
    destroy() {
      sheet.destroy()
      batch?.destroy({ texture: true, textureSource: true })
      layer.destroy({ children: true })
    },
  }
}
