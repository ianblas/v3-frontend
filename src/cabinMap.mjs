import { busMap, mapPalette } from './busMap.mjs'
import { tipAt } from './insights.mjs'
import { cabinBounds, BUS_X } from './boarding.mjs'
import { threshold, rearDoorY } from './streetLayout.mjs'
import { smooth } from './fleet.mjs'

const { halfWidth, top, bottom } = cabinBounds
const width = 2 * halfWidth,
  height = bottom - top

// The street may filter or cap a roster while count still describes the full forecast.
export function pendingMapEnabled(options, slot) {
  return options.tileCabins && !!slot?.ids?.length
}

export function cabinMap(ids, rows, eth, base, mirrored, matrix, confirmed = false, extra = 0) {
  const measured = confirmed && eth && ids?.every((id) => rows.get(id)?.used > 0)
  // Count-only blocks and incomplete rows must never acquire invented areas.
  if (
    !ids?.length ||
    ids.some((id) => {
      const r = rows.get(id)
      const size = eth ? (measured ? r?.used : (r?.estimatedGas ?? r?.gas)) : r?.vsize
      return !(size > 0 && Number.isFinite(size) && Number.isFinite(r.fee))
    })
  )
    return
  const price = (r) => (base == null ? r.fee : base + tipAt(r, base))
  const cells = busMap(
    ids,
    rows,
    eth,
    price,
    measured,
    confirmed ? 'block' : 'fee',
    width / (height + extra),
  )
  const { ramp } = mapPalette(eth, matrix)
  const layout = new Map()
  for (const c of cells) {
    // The street root flips the second pane. Counter-mirror the ordering.
    const x = (c.x + c.w / 2 - 0.5) * width * (mirrored ? -1 : 1)
    const y = top + (c.y + c.h / 2) * (height + extra)
    const w = c.w * width,
      h = c.h * (height + extra)
    const diameter = Math.min(w, h)
    const color = ramp[Math.round(c.level * 127)]
    layout.set(c.id, { id: c.id, x, y, w, h, diameter, color, rate: c.rate, size: c.size })
  }
  return layout
}

// Finish walking before changing form. Reverse the phases at the rear
// door so a departing tile becomes a person before it moves.
export function tileFlight(tile, progress, exiting, extra = 0) {
  const phase = Math.max(0, Math.min(1, exiting ? 1 - progress : progress))
  const t = Math.min(1, phase / 0.64)
  const u = 1 - t
  const door = exiting ? rearDoorY + extra : 64
  const start = threshold - BUS_X
  const x = start * u * u * u - 3 * 17 * u * u * t + tile.x * t * t * t
  const y = t === 1 ? tile.y : door + (tile.y - door) * smooth(t)
  const sign = exiting ? -1 : 1
  const dx = sign * ((-17 - start) * u * u + 34 * u * t + tile.x * t * t)
  const dy = sign * 2 * (tile.y - door) * u * t
  const distance = Math.hypot(tile.x - start, tile.y - door)
  const mix = smooth((phase - 0.68) / 0.32)
  return {
    x,
    y,
    dx,
    dy,
    distance: (exiting ? 1 - t : t) * distance,
    walk: t,
    mix,
    w: tile.w,
    h: tile.h,
    color: tile.color,
  }
}

// The street budget limits animated walkers. A visible cabin is a single
// bitmap and can show the full projected block, including filtered bids.
// Keep these extra seats out of queue, exchange and boarding calculations.
/** @param {import('./traffic').Traffic} live */
export function cabinView(live) {
  const { buses, projections, inventory, seats } = live
  if (buses === projections) return live
  const missing = new Set()
  const full = buses.map((slot, index) => {
    const block = projections[index]
    if (
      !slot.ids ||
      slot.ids.length === slot.count ||
      !block?.ids ||
      block.ids.length !== slot.count ||
      block.base !== slot.base
    )
      return slot
    // Custom inventory services can supply their own order or membership.
    let cursor = 0
    for (const id of block.ids) if (id === slot.ids[cursor]) cursor++
    if (cursor !== slot.ids.length) return slot
    for (const id of block.ids) if (!seats.rows.has(id)) missing.add(id)
    return block
  })
  if (!missing.size) return live
  const rows = new Map(seats.rows)
  for (const row of inventory.rows) if (missing.has(row.id)) rows.set(row.id, row)
  const assignments = new Map(seats.assignments)
  const ranks = new Map(seats.ranks)
  for (const [index, block] of full.entries()) {
    if (block === buses[index] || !block.ids) continue
    if (block.ids.some((id) => !rows.has(id))) {
      full[index] = buses[index]
      continue
    }
    for (const [rank, id] of block.ids.entries()) {
      assignments.set(id, index)
      ranks.set(id, rank)
    }
  }
  return { ...live, buses: full, seats: { ...seats, rows, assignments, ranks } }
}
