import { portraitSize } from './tileMorph.mjs'
import { cabinMap } from './cabinMap.mjs'
import { drawPassenger, isabella } from './passengerV3.mjs'
import { smooth } from './fleet.mjs'
import type { Transaction } from './live'

export type Tile = {
  id: string
  x: number
  y: number
  w: number
  h: number
  diameter: number
  color: string
  rate: number
  size: number
}

export type MapSource = {
  ids: readonly string[]
  eth: boolean
  base?: number
  mirrored: boolean
  confirmed?: boolean
}

const blocks = new WeakMap<
  readonly Transaction[],
  { ids: string[]; rows: Map<string, Transaction> }
>()
export function confirmedMap(roster: readonly Transaction[], eth: boolean, mirrored: boolean) {
  let entry = blocks.get(roster)
  if (!entry) {
    entry = { ids: roster.map((t) => t.id), rows: new Map(roster.map((t) => [t.id, t])) }
    blocks.set(roster, entry)
  }
  return { ids: entry.ids, rows: entry.rows, confirmed: true, eth, mirrored }
}

type Moving = { from: Tile; to: Tile; tile: Tile }

// Reuse the cabin bitmap and its GPU texture. Only moving walkers have
// display objects. Even thousands of parked tiles are a single sprite.
export function tileLayer(
  bitmap: ImageData,
  ctx: CanvasRenderingContext2D,
  matrix: boolean,
  upload: () => void,
  privacy = false,
) {
  const words = new Uint32Array(bitmap.data.buffer)
  const colors = new Map<string, number>()
  const rgba = new Uint8ClampedArray(4)
  const packed = new Uint32Array(rgba.buffer)
  function ink(hex: string, dim: boolean) {
    const key = dim ? hex + 'd' : hex
    let value = colors.get(key)
    if (value == null) {
      const rgb = parseInt(hex.slice(1), 16)
      rgba[0] = rgb >>> 16
      rgba[1] = (rgb >>> 8) & 255
      rgba[2] = rgb & 255
      rgba[3] = dim ? 68 : 255
      value = packed[0]
      colors.set(key, value)
    }
    return value
  }
  let cells: Map<string, Tile> | undefined
  let last: MapSource | undefined
  let lastRows: ReadonlyMap<string, Transaction> | undefined
  let lastMarks: ReadonlyMap<string, string> | undefined
  let lastGroup: ReadonlySet<string> | undefined
  let lastBoarders: ReadonlySet<string> | undefined
  let moving: Moving[] = []
  let lastTrim = 0
  let start = 0,
    nextFrame = 0,
    seen = -Infinity
  function reset() {
    last = cells = lastRows = lastBoarders = lastMarks = lastGroup = undefined
    moving = []
  }
  let lastX = NaN,
    lastY = NaN,
    picked = ''
  function pick(x: number, y: number) {
    if (!cells || Math.abs(x) > 39 || y < 39 || y > 245 - lastTrim) return ''
    if (x === lastX && y === lastY) return picked
    lastX = x
    lastY = y
    let hit = ''
    for (const cell of cells.values()) {
      if (
        Math.abs(cell.x - x) <= cell.w / 2 &&
        Math.abs(cell.y - y) <= cell.h / 2 &&
        !lastBoarders?.has(cell.id)
      )
        hit = cell.id
    }
    picked = hit
    return hit
  }
  function update(
    source: MapSource,
    rows: ReadonlyMap<string, Transaction>,
    boarders: ReadonlySet<string>,
    marks: ReadonlyMap<string, string> | undefined,
    group: ReadonlySet<string> | undefined,
    now: number,
    animate: boolean,
    trim: number,
  ) {
    const changed = last?.ids !== source.ids || lastRows !== rows || last.base !== source.base
    const continuous = animate && now - seen < 180
    seen = now
    if (changed) {
      const prior = cells
      last = source
      lastRows = rows
      cells = cabinMap(
        source.ids,
        rows,
        source.eth,
        source.base,
        source.mirrored,
        matrix,
        source.confirmed,
        source.confirmed ? 0 : -trim,
      )
      moving = []
      if (cells && prior && continuous) {
        for (const [id, to] of cells) {
          const from = prior.get(id)
          if (!from || boarders.has(id) || lastBoarders?.has(id)) continue
          if (
            Math.max(
              Math.abs(from.x - to.x),
              Math.abs(from.y - to.y),
              Math.abs(from.w - to.w),
              Math.abs(from.h - to.h),
            ) < 0.6
          )
            continue
          const tile = { ...to }
          cells.set(id, tile)
          moving.push({ from, to, tile })
        }
        start = now
      }
    }
    if (!cells) return false
    const resized = trim !== lastTrim
    if (source.confirmed && (changed || resized)) {
      const ratio = (206 - trim) / (206 - (changed ? 0 : lastTrim))
      for (const c of cells.values()) {
        c.y = 39 + (c.y - 39) * ratio
        c.h *= ratio
        c.diameter = Math.min(c.w, c.h)
      }
    }
    lastTrim = trim
    const repaint =
      resized ||
      changed ||
      marks !== lastMarks ||
      group !== lastGroup ||
      (boarders !== lastBoarders &&
        ([...boarders].some((id) => cells!.has(id)) ||
          (lastBoarders && [...lastBoarders].some((id) => cells!.has(id)))))
    if (!repaint && (!moving.length || (continuous && now < nextFrame))) return true
    lastX = NaN
    const began = performance.now()
    lastBoarders = boarders
    lastGroup = group
    lastMarks = marks
    if (moving.length) {
      const t = continuous ? smooth((now - start) / 330) : 1
      for (const { from, to, tile } of moving) {
        tile.x = from.x + (to.x - from.x) * t
        tile.y = from.y + (to.y - from.y) * t
        tile.w = from.w + (to.w - from.w) * t
        tile.h = from.h + (to.h - from.h) * t
        tile.diameter = Math.min(tile.w, tile.h)
      }
      if (t === 1) moving = []
    }
    words.fill(0)
    const stride = bitmap.width
    for (const c of cells.values()) {
      // Reserve the map area while the walker owns the portrait and hit
      // target. A newly populated block may have its whole roster in transit.
      const boarding = boarders.has(c.id)
      const dim = !!group && !group.has(c.id) && !marks?.has(c.id)
      const color = ink(c.color, boarding || dim)
      const x = (40 + c.x) * 3,
        y = (c.y - 38) * 3
      const gap = Math.min(2, c.diameter * 0.39)
      const left = Math.round(x - (c.w * 3 - gap) / 2),
        top = Math.round(y - (c.h * 3 - gap) / 2)
      const right = Math.max(left + 1, Math.round(x + (c.w * 3 - gap) / 2))
      const end = Math.max(top + 1, Math.round(y + (c.h * 3 - gap) / 2))
      for (let j = top; j < end; j++) words.fill(color, j * stride + left, j * stride + right)
      if (boarding) continue
      const d = portraitSize(c.w, c.h)
      if (d)
        drawPassenger(
          bitmap.data,
          privacy ? isabella : c.id,
          0,
          matrix,
          stride,
          Math.round(x - d / 2),
          Math.round(y - d / 2),
          d,
          dim ? 68 : 255,
        )
    }
    ctx.putImageData(bitmap, 0, 0)
    if (marks) {
      ctx.lineWidth = 1.3
      for (const [id, color] of marks) {
        const c = cells.get(id)
        if (!c || boarders.has(id)) continue
        ctx.strokeStyle = color
        ctx.strokeRect(c.x + 40 - c.w / 2, c.y - 38 - c.h / 2, c.w, c.h)
      }
    }
    upload()
    nextFrame = now + Math.min(75, Math.max(16, (performance.now() - began) * 8))
    return true
  }
  return { pick, reset, update, get: (id: string) => cells?.get(id) }
}
