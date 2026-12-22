import { tileLayer, type MapSource } from './cabinTiles'
import { passengerBorder, borderScale } from './outlines'
import type { Transaction } from './live'
import { riderAt } from './seating.mjs'
import { drawPassenger, passengerPixel, isabella } from './passengerV3.mjs'
import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { identity } from './crowd.mjs'
import { smooth } from './fleet.mjs'
import { seat, cabinBounds, confirmedY } from './boarding.mjs'

// Only the static part of the roster is rasterized. Street sprites own the
// arriving passengers until the departing bus leaves the viewport.
export function cabin(parent: Container, matrix: boolean, privacy = false, extra = 0) {
  const inside = new Container()
  parent.addChild(inside)
  const floor = new Graphics()
  const { halfWidth, top, bottom } = cabinBounds
  floor
    .roundRect(-halfWidth, top, halfWidth * 2, bottom - top, 4)
    .fill(matrix ? 0x01190e : 0x25313b)
  inside.addChild(floor)
  let trim = 0,
    paintedTrim = 0
  function resize(next: number) {
    trim = next
    floor.scale.y = 1 - trim / (bottom - top)
    floor.y = top * (1 - floor.scale.y)
  }
  const canvas = document.createElement('canvas')
  canvas.width = 80 * 3
  canvas.height = (208 + extra) * 3
  const ctx = canvas.getContext('2d')!
  const bitmap = ctx.createImageData(canvas.width, canvas.height)
  ctx.scale(3, 3)
  ctx.imageSmoothingEnabled = false
  const texture = Texture.from(canvas)
  const tiles = tileLayer(bitmap, ctx, matrix, () => texture.source.update(), privacy)
  let mapped = false
  const layer = new Sprite(texture)
  layer.position.set(-40, 38)
  layer.scale.set(1 / 3)
  inside.addChild(layer)
  type Roster = readonly (string | Transaction)[]
  let lastRoster: Roster | undefined
  let lastBoarders: ReadonlySet<string> | undefined
  let lastGroup: ReadonlySet<string> | undefined
  let lastMarks: ReadonlyMap<string, string> | undefined
  type Spot = {
    id: string
    x: number
    y: number
    diameter: number
    left: number
    top: number
    size: number
    hidden: boolean
    target: ReturnType<typeof seat>
    fromX: number
    fromY: number
    fromSize: number
    started: number
    duration: number
  }
  let layout: Spot[] = []
  let positions = new Map<string, Spot>()
  let moving = false
  let nextPaint = 0
  let lastFrame = -Infinity
  function place(p: Spot) {
    p.size = Math.round(p.diameter * 3)
    p.left = Math.round((40 + p.x) * 3 - p.size / 2)
    p.top = Math.round((p.y - 38) * 3 - p.size / 2)
  }
  const spots: Spot[] = []
  let lastRows: ReadonlyMap<string, Transaction> | undefined
  // Pointer picking is local to the existing bitmap. No per-seat Pixi objects.
  function opaque(id: string, u: number, v: number) {
    return passengerPixel(privacy ? isabella : id, 0, u, v)
  }
  function pick(x: number, y: number): string {
    if (!inside.visible || inside.alpha < 0.25) return ''
    if (y > bottom - trim) return ''
    if (mapped) return tiles.pick(x, y)
    return riderAt(spots, x, y, opaque)
  }
  let lastStart = -1,
    lastCount = -1
  function update(
    start: number,
    count: number,
    roster: Roster,
    boarders: ReadonlySet<string>,
    rows: ReadonlyMap<string, Transaction>,
    marks?: ReadonlyMap<string, string>,
    group?: ReadonlySet<string>,
    now = 0,
    animate = false,
    source?: MapSource,
  ) {
    if (source && tiles.update(source, rows, boarders, marks, group, now, animate, trim)) {
      if (!mapped) {
        layout = []
        positions.clear()
        spots.length = 0
        lastRoster = undefined
      }
      mapped = true
      return
    }
    if (mapped) {
      mapped = false
      tiles.reset()
    }
    const same =
      (!extra || trim === paintedTrim || source?.confirmed || typeof roster[0] !== 'string') &&
      start === lastStart &&
      count === lastCount &&
      roster === lastRoster &&
      rows === lastRows
    const continuity = animate && start === lastStart && now - lastFrame < 180
    lastFrame = now
    const resized = trim !== paintedTrim
    paintedTrim = trim
    const unchanged =
      !resized && same && group === lastGroup && marks === lastMarks && boarders === lastBoarders
    if (unchanged && (!moving || (continuity && now < nextPaint))) return
    const began = performance.now()
    // Moving passengers only invalidate their old/new scan lines. Include
    // overlapping seats in rank order so picking and occlusion stay exact.
    let first = canvas.height,
      end = 0
    if (resized || !same || group !== lastGroup || marks?.size || lastMarks?.size) {
      first = 0
      end = canvas.height
    }
    if (!same) {
      const previous = positions
      positions = new Map()
      layout = roster.map((entry, rank) => {
        const id = typeof entry === 'string' ? entry : entry.id
        const row = typeof entry === 'string' ? rows.get(id) : entry
        const target = seat(identity(id), count, row, rank, typeof entry === 'string' ? -trim : 0)
        const old = continuity ? previous.get(id) : undefined
        // Repeated snapshots must not restart an in-flight walk. A new
        // destination starts at the last painted position, even mid-stride.
        if (old && !old.hidden && !boarders.has(id)) {
          const prior = old.target
          if (target.x !== prior.x || target.y !== prior.y || target.diameter !== prior.diameter) {
            old.fromX = old.x
            old.fromY = old.y
            old.fromSize = old.diameter
            old.started = now
            const distance = Math.hypot(target.x - old.x, target.y - old.y)
            old.duration = distance < 0.6 ? 0 : Math.min(520, 155 + distance * 4)
            old.target = target
            if (!old.duration) {
              Object.assign(old, target)
              place(old)
            }
          }
          positions.set(id, old)
          return old
        }
        const p = {
          ...target,
          id,
          target,
          size: 0,
          left: 0,
          top: 0,
          hidden: false,
          fromX: 0,
          fromY: 0,
          fromSize: 0,
          started: 0,
          duration: 0,
        }
        place(p)
        positions.set(id, p)
        return p
      })
    }
    lastRoster = roster
    lastRows = rows
    lastBoarders = boarders
    lastGroup = group
    lastMarks = marks
    lastStart = start
    lastCount = count
    spots.length = 0
    moving = false
    for (const spot of layout) {
      const hidden = boarders.has(spot.id)
      if (resized || (!same && trim)) {
        spot.y = confirmedY(spot.target.y, typeof roster[0] === 'string' ? 0 : trim)
        place(spot)
      }
      if (spot.duration) {
        first = Math.min(first, Math.max(0, spot.top))
        end = Math.max(end, Math.min(canvas.height, spot.top + spot.size))
        const t = continuity && !hidden ? smooth((now - spot.started) / spot.duration) : 1
        if (t === 1) {
          Object.assign(spot, spot.target)
          spot.duration = 0
        } else {
          moving = true
          spot.x = spot.fromX + (spot.target.x - spot.fromX) * t
          spot.y = spot.fromY + (spot.target.y - spot.fromY) * t
          spot.diameter = spot.fromSize + (spot.target.diameter - spot.fromSize) * t
        }
        place(spot)
        first = Math.min(first, Math.max(0, spot.top))
        end = Math.max(end, Math.min(canvas.height, spot.top + spot.size))
      }
      if (hidden !== spot.hidden) {
        first = Math.min(first, Math.max(0, spot.top))
        end = Math.max(end, Math.min(canvas.height, spot.top + spot.size))
        spot.hidden = hidden
      }
      if (!hidden) spots.push(spot)
    }
    if (end <= first) return
    // Scratch pixels outside the dirty strip are never committed.
    bitmap.data.fill(0, first * canvas.width * 4, end * canvas.width * 4)
    for (const spot of spots) {
      if (spot.top >= end || spot.top + spot.size <= first) continue
      const alpha = group && !group.has(spot.id) && !marks?.has(spot.id) ? 82 : 255
      drawPassenger(
        bitmap.data,
        privacy ? isabella : spot.id,
        0,
        matrix,
        canvas.width,
        spot.left,
        spot.top,
        spot.size,
        alpha,
      )
    }
    ctx.putImageData(bitmap, 0, 0, 0, first, canvas.width, end - first)
    // Only explicit selections use outlines. House hover never creates seat masks.
    if (marks)
      for (const p of spots) {
        const color = marks.get(p.id)
        if (!color) continue
        const size = p.diameter * borderScale
        ctx.drawImage(
          passengerBorder(privacy ? isabella : p.id, 0, true, color),
          40 + p.x - size / 2,
          p.y - 38 - size / 2,
          size,
          size,
        )
      }
    if (trim + extra > 0) ctx.clearRect(0, bottom - top + 1 - trim, 80, extra + trim + 1)
    texture.source.update()
    // Limit only animation repaints. Interaction and feed changes are immediate.
    if (moving) nextPaint = now + Math.min(80, Math.max(15, (performance.now() - began) * 8))
  }
  return {
    inside,
    passengers: layer,
    resize,
    update,
    pick,
    tile: tiles.get,
    position: (id: string) => positions.get(id),
    destroy: () => texture.destroy(true),
  }
}
