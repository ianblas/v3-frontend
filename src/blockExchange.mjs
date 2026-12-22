import { seat, BUS_X } from './boarding.mjs'
import { tileFlight } from './cabinMap.mjs'
import { identity, fromMarket, along } from './crowd.mjs'
import { pace, transactionScale } from './encoding.mjs'
import { PITCH, extension, occupiedExtra, STOP, smooth, doorwayY } from './fleet.mjs'
import { threshold, rearDoorY, curbX } from './streetLayout.mjs'
import { approachPose } from './seating.mjs'
import { clamp, mix } from './model.mjs'

// Indices after a direct child arrives: -1 is the departing vehicle, 0
// was the second vehicle, etc. Comparing indices without that shift sends
// the wrong people through the doors on every new head.
export function followsHead(before, after) {
  return !(
    !before ||
    !after ||
    before.pool.source !== after.pool.source ||
    after.block.parent !== before.block.id ||
    after.block.height !== before.block.height + 1
  )
}
export function exchanges(before, after, trips, time, lookup, watch) {
  if (!followsHead(before, after)) return new Map()
  const confirmed = new Map(after.block.rows.map((row, i) => [row.id, i]))
  return planMoves(before, after, trips, time, lookup, watch, confirmed)
}

// Bitcoin fees reshuffle the whole fleet between confirmations. A seat
// change must animate even without an identifiable next bus, sidewalk
// slot, or room in the walker pool.
export function projectionExits(before, after, trips, time, lookup, watch, active) {
  if (
    !before ||
    before === after ||
    before.block.id !== after.block.id ||
    before.pool.source !== after.pool.source ||
    !before.buses[0]?.ids ||
    !after.buses[0]?.ids
  )
    return active
  const exits = planMoves(before, after, trips, time, lookup, watch, null, active)
  if (!exits.size) return active
  return new Map([...active, ...exits])
}

function planMoves(before, after, trips, time, lookup, watch, confirmed, active = undefined) {
  const moves = new Map()
  const pitch = PITCH + extension(before.pool.chain)
  const shift = confirmed ? 1 : 0
  const walking = new Map(trips.map((t) => [t.rider.id, t]))
  const pinned = new Set(watch)
  for (const [id, old] of before.seats.assignments) {
    const from = old - shift
    const load = before.buses[old].load
    const extra = extension(before.pool.chain, load)
    const door = rearDoorY + extra
    // Own transfers as well as exits, including bursts over the walker cap.
    // Keep a move alive through overlapping deltas and fast re-entries.
    if (!shift && (active?.has(id) || after.seats.assignments.get(id) === old)) continue
    const rank = confirmed?.get(id)
    const to = rank == null ? after.seats.assignments.get(id) : -1
    const trip = walking.get(id)
    const approaching = trip && time < trip.start + trip.duration
    if (from === to && !approaching) continue
    const rider = before.seats.rows.get(id)
    if (!rider) continue
    const seed = identity(id)
    // A walker who hasn't boarded can't walk back out of the bus.
    const outside = approaching
      ? approachPose(trip, Math.max(time, trip.start), STOP + old * pitch, true)
      : undefined
    const tile = outside ? undefined : lookup?.(old, id)
    const spot =
      tile ??
      seat(
        seed,
        before.buses[old].count,
        rider,
        before.seats.ranks.get(id),
        occupiedExtra(extra, load),
      )
    const speed = pace(rider, before.buses[old].base)
    const start = time + (outside ? 0 : (seed % 361) / 1000)
    const exitAt = outside
      ? time
      : start + 0.39 + 0.21 * (1 - speed) + Math.abs(spot.y - door) / 820
    const x = outside?.x ?? threshold,
      y = outside?.y ?? STOP + old * pitch + door
    const m = {
      id,
      rider,
      seed,
      from,
      shift,
      extra,
      pitch,
      to,
      rank,
      spot,
      tile,
      outside,
      x,
      y,
      start,
      exitAt,
      speed,
      pinned: pinned.has(id) || pinned.has(rider.from) || pinned.has(rider.to),
      enter: 0,
      finish: 0,
      destination: undefined,
    }
    moves.set(id, m)
  }
  if (!shift && moves.size) {
    // Lowest-rate departures start first. Preserve pending package members.
    const leaving = [...moves.values()]
      .filter((m) => !m.outside)
      .sort((a, b) => a.rider.fee - b.rider.fee || a.id.localeCompare(b.id))
    for (const [i, m] of leaving.entries()) {
      const delay = Math.min(0.76, i * 0.046)
      const duration = m.exitAt - m.start
      m.start = time + delay
      m.exitAt = m.start + duration
    }
  }
  return moves
}

// Re-read destinations when the next mempool delta arrives. The confirmed
// roster is authoritative. Missing IDs may leave the scene but cannot be
// assigned a made-up seat, queue position, or dropped/replaced status.
export function routeExchanges(moves, live, queue) {
  let hold = 0
  for (const m of moves.values()) {
    const to = m.rank == null ? live.seats.assignments.get(m.id) : -1
    const destination = to == null ? queue.get(m.id) : null
    if (!m.finish || m.to !== to) {
      const endY = to == null ? (destination?.y ?? m.y + 46) : STOP + (to + m.shift) * m.pitch + 64
      const distance = Math.hypot(
        m.x - (to == null ? (destination?.x ?? curbX - 80) : threshold),
        endY - m.y,
      )
      if (m.outside?.aisleY != null) {
        m.market = fromMarket(
          m.outside,
          { x: to != null ? threshold : (destination?.x ?? curbX - 78), y: endY },
          m.seed,
          to != null,
        )
      }
      m.enter = m.exitAt + Math.min(1.88, 0.3 + distance / (285 + m.speed * 185))
      // Release cache masks in small groups rather than repainting every
      // large block for every individual arrival.
      m.finish = Math.ceil((m.enter + (to == null ? 0 : 0.64)) * 8) / 8
    }
    m.destination = destination
    m.to = to
    const block = to === -1 ? live.block : live.buses[to]
    if (block)
      m.end = seat(
        m.seed,
        to === -1 ? block.rows.length : block.count,
        to === -1 ? block.rows[m.rank] : live.seats.rows.get(m.id),
        m.rank ?? live.seats.ranks.get(m.id),
        to === -1 ? 0 : occupiedExtra(extension(live.pool.chain, block.load), block.load),
      )
    if (m.shift && !m.outside) hold = Math.max(hold, m.exitAt + 0.32)
    if (to === -1) hold = Math.max(hold, m.enter + 0.1)
  }
  return hold
}

function inside(spot, tile, top, t, exiting, extra = 0) {
  const pose = tileFlight(spot, t, exiting, extra)
  const diameter = tile ? 14 : mix(18, spot.diameter, pose.mix)
  return {
    ...pose,
    x: BUS_X + pose.x,
    y: top + pose.y,
    diameter,
    alpha: 1,
    mix: tile ? pose.mix : 0,
  }
}
export function exchangePose(m, time, front, lookup) {
  if (time >= m.finish) return
  const origin = m.shift ? STOP + (m.from + 1) * m.pitch : front(m.from)
  if (time < m.exitAt)
    return inside(m.spot, m.tile, origin, (time - m.start) / (m.exitAt - m.start), true, m.extra)
  const assigned = m.to != null
  const top = assigned ? front(m.to) : 0
  if (assigned && time >= m.enter) {
    const tile = lookup?.(m.to, m.id)
    return inside(tile ?? m.end, tile, top, (time - m.enter) / (m.finish - m.enter), false)
  }
  // Bend out to the sidewalk first so a long transfer doesn't cross
  // intervening cabins. The last segment tracks the moving front door.
  const t = clamp((time - m.exitAt) / (m.enter - m.exitAt))
  const u = 1 - t
  const y0 = m.outside ? m.y : origin + rearDoorY + m.extra
  const x1 = assigned ? threshold : (m.destination?.x ?? curbX - 78)
  const y1 = assigned ? top + 64 : (m.destination?.y ?? m.y + 46)
  const bend = curbX - 45 - (m.seed % 48)
  const a = m.outside ? Math.min(m.x + 74, bend) : bend
  const b = assigned ? bend : x1 + 12
  let x = m.x * u * u * u + 3 * a * t * u * u + 3 * b * t * t * u + x1 * t * t * t
  let y = doorwayY(x, mix(y0, y1, smooth(t)), t < 0.5 ? y0 : y1)
  let dx = (a - m.x) * u * u + 2 * (b - a) * u * t + (x1 - b) * t * t
  let dy = 2 * (y1 - y0) * t * u
  if (m.market) {
    const q = along(m.market, t)
    x = q.x
    y = doorwayY(x, q.y, y1)
    dx = q.dx
    dy = q.dy
  }
  const size = 40 * transactionScale(m.rider)
  const entry = m.outside ? size * m.outside.scale : m.tile ? 14 : 18
  const street = mix(entry, size, smooth(t / 0.28))
  const diameter = assigned
    ? mix(street, lookup?.(m.to, m.id) ? 14 : 18, smooth((t - 0.72) / 0.28))
    : street
  return {
    x,
    y,
    dx,
    dy,
    distance: t * (130 + Math.abs(y1 - m.y)),
    diameter,
    alpha: assigned || m.destination ? 1 : 1 - smooth((t - 0.55) / 0.45),
    mix: 0,
  }
}
