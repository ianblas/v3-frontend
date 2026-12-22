import { rearDoorY, marketExitX, approachX, queueEdge, curbX, threshold } from './streetLayout.mjs'
import { byPriority, pace, transactionScale, ethereumRiders } from './encoding.mjs'
import { doorLead, cubicPath, fromMarket, walking, identity } from './crowd.mjs'
import { boardingPlan, cabinPose, seat, BUS_X } from './boarding.mjs'
import { STOP, PITCH, extension, occupiedExtra, smooth, doorScale, doorwayY } from './fleet.mjs'
import { route } from './motion.mjs'

// An aggregate vehicle reserves capacity, never specific transaction IDs.
export function seating(pool, buses, chain = '', population = pool.rows) {
  const riders = chain === 'eth' ? ethereumRiders(pool.rows, population) : pool.rows
  const assignments = new Map(),
    ranks = new Map()
  let aggregate = 0
  for (const [index, bus] of buses.entries()) {
    if (bus.ids)
      for (const [rank, id] of bus.ids.entries()) {
        assignments.set(id, index)
        ranks.set(id, rank)
      }
    else aggregate += bus.count
  }
  return {
    assignments,
    ranks,
    estimated: aggregate > 0,
    outside: Math.max(0, pool.ids.length - assignments.size - aggregate),
    waiting:
      chain === 'btc' && !pool.policy
        ? riders.filter((r) => !assignments.has(r.id))
        : riders
            .filter((r) => !assignments.has(r.id))
            .sort(byPriority(buses[0]?.base ?? pool.nextBaseFee, pool.policy)),
    rows: new Map(riders.map((r) => [r.id, r])),
  }
}

// Use the previous manifest for the walk out, and the new one for boarding.
// The interior leg stays in local coordinates while the vehicle moves.
export function rearExit(current, rider, index, time, order) {
  const seed = identity(rider.id)
  const load = current.buses[index].load
  const extra = extension(current.pool?.chain, load)
  const door = rearDoorY + extra
  const spot = seat(
    seed,
    current.buses[index].count,
    current.seats.rows.get(rider.id),
    current.seats.ranks.get(rider.id),
    occupiedExtra(extra, load),
  )
  const start = time + Math.min(order, 9) * 0.065 + (seed % 37) / 1000
  const path = cubicPath(spot, { x: threshold - BUS_X, y: door }, 0, spot.y, -12, door)
  const duration = 0.14 + path.length / (220 + 120 * pace(rider, current.buses[index].base))
  return {
    index,
    start,
    path,
    duration,
    at: start + duration,
    door,
    extra,
    origin: { x: threshold, y: STOP + (PITCH + extension(current.pool?.chain)) * index + door },
    fit: doorScale(34 * transactionScale(rider)),
    scale: spot.diameter / (34 * transactionScale(rider)),
  }
}
export function exitPose(exit, time, y, seed, motion) {
  const progress = (time - exit.start) / exit.duration
  const p = walking(exit.path, progress, seed, motion && progress > 0)
  p.x += BUS_X
  p.y += y
  p.scale = exit.scale + (exit.fit - exit.scale) * smooth(progress)
  return p
}

// A forecast is already seated on initial sync. Animate live additions and
// promotions from the queue, with a continuous path through the correct door.
/** @param {number} [rank] @param {number} [base] */
export function approachBus(
  rider,
  chain,
  index,
  count,
  time,
  height,
  from,
  door,
  rank,
  base,
  load = 1,
) {
  const seed = identity(rider.id)
  const info = route(seed % 10007, rider, true, chain)
  const house = !from && door != null
  const pitch = PITCH + extension(chain)
  const y = STOP + pitch * index + 64
  const start =
    from ?? (house ? door : { x: approachX(info.beat), y: Math.max(height + 38, y + 110) })
  const path =
    house || from?.aisleY != null
      ? fromMarket(start, { x: threshold, y }, seed, true)
      : cubicPath(
          start,
          { x: threshold, y },
          Math.min(queueEdge + 8, start.x + 35),
          start.y + (y - start.y) * 0.54,
          queueEdge - 67 + (seed % 76),
          y,
          house,
        )
  const plan = boardingPlan(
    start,
    seed,
    count,
    rider,
    rank,
    base,
    occupiedExtra(extension(chain, load), load),
  )
  const duration = path.length / (156 + 218 * pace(rider, base))
  return {
    exit: /** @type {ReturnType<typeof rearExit> | undefined} */ (undefined),
    rider,
    pitch,
    index,
    seed,
    path,
    plan,
    start: time,
    duration,
    finish: time + duration + plan.duration,
  }
}
export function approachPose(
  trip,
  time,
  busY,
  motion,
  sourceY = trip.exit?.origin.y - (trip.exit?.door ?? rearDoorY),
) {
  if (trip.exit && time < trip.start) return exitPose(trip.exit, time, sourceY, trip.seed, motion)
  const { path, seed, plan, rider, duration } = trip
  const age = time - trip.start
  if (age >= duration)
    return cabinPose(plan, age - duration, busY, 34 * transactionScale(rider), motion)
  const p = walking(path, age / duration, seed, motion)
  // A moving block can only pull a walker off the aisle once clear of the shops.
  const progress = path.fromHouse ? (p.x - marketExitX) / (threshold - marketExitX) : age / duration
  if (trip.exit)
    p.y += (sourceY + (trip.exit.door ?? rearDoorY) - trip.exit.origin.y) * (1 - smooth(progress))
  p.y += (busY - STOP - (trip.pitch ?? PITCH) * trip.index) * smooth(progress)
  const center = trip.exit && progress < 0.5 ? sourceY + (trip.exit.door ?? rearDoorY) : busY + 64
  p.y = doorwayY(p.x, p.y, center)
  p.scale *= doorScale(34 * transactionScale(rider), p.x)
  return p
}

// A seat belongs to exactly one layer. The cached cabin omits active walkers
// until the next reconciliation after their trip ends.
/** @param {(row:any)=>{x:number,y:number}|undefined} [origin] */
export function incoming(
  current,
  next,
  trips,
  previous,
  time,
  height,
  chain,
  limit,
  origin = (_row) => undefined,
  exchanging = new Map(),
) {
  if (!current || current.pool.source !== next.pool.source) return []
  const result = trips.filter(
    (t) => t.finish > time && next.seats.assignments.get(t.rider.id) === t.index,
  )
  const orders = new Map()
  const active = new Map(trips.map((t) => [t.rider.id, t]))
  const moving = new Set(result.map((t) => t.rider.id))
  for (const [id, index] of next.seats.assignments) {
    if (result.length >= limit) break
    if (moving.has(id) || exchanging.has(id)) continue
    const old = current.seats.assignments.get(id)
    if (old != null) {
      // On a new head the block exchange owns all previous passengers.
      if (old === index || current.block.id !== next.block.id) continue
      const rider = next.seats.rows.get(id)
      if (!rider) continue
      const prior = active.get(id)
      const order = orders.get(old) ?? 0
      const bus = next.buses[index]
      const destination = { x: threshold, y: STOP + (PITCH + extension(chain)) * index + 64 }
      // If the projection changes mid-walk, continue from the current pose.
      const walkingNow = prior && time >= prior.start && time < prior.start + prior.duration
      const exit = walkingNow
        ? undefined
        : prior && time < prior.start
          ? prior.exit
          : rearExit(current, rider, old, time, order)
      const start = walkingNow
        ? approachPose(prior, time, STOP + old * (PITCH + extension(chain)), true)
        : exit?.origin
      const trip = approachBus(
        rider,
        chain,
        index,
        bus.count,
        exit?.at ?? time,
        height,
        start,
        exit ? undefined : origin(rider),
        next.seats.ranks.get(id),
        bus.base,
        bus.load,
      )
      if (exit) {
        orders.set(old, order + 1)
        trip.exit = exit
        const lane = curbX - 55 - (trip.seed % 31)
        trip.path = cubicPath(exit.origin, destination, lane, exit.origin.y, lane, destination.y)
        trip.duration = trip.path.length / (156 + 218 * pace(rider, bus.base))
        trip.finish = trip.start + trip.duration + trip.plan.duration
      }
      result.push(trip)
      continue
    }
    // The Bitcoin projection can replace thousands of IDs on a head change.
    // Do not animate an entire new snapshot as simultaneous arrivals.
    if (chain !== 'eth' && current.block.id !== next.block.id) continue
    const row = next.seats.rows.get(id)
    if (!row) continue
    const previousPosition = previous.get(id)?.last
    const door = previousPosition ? undefined : origin(row)
    result.push(
      approachBus(
        row,
        chain,
        index,
        next.buses[index].count,
        time + (door ? doorLead : 0),
        height,
        previousPosition,
        door,
        next.seats.ranks.get(id),
        next.buses[index].base,
        next.buses[index].load,
      ),
    )
  }
  return result
}

// Cabin pixels are composited back to front. A gap in the foremost
// silhouette can reveal a different rider or the bus floor underneath.
export function riderAt(spots, x, y, opaque) {
  const px = Math.floor((x + 40) * 3),
    py = Math.floor((y - 38) * 3)
  if (px < 0 || py < 0 || px >= 240) return ''
  for (let i = spots.length - 1; i >= 0; i--) {
    const p = spots[i],
      d = Math.round(p.diameter * 3)
    const u = px - Math.round((p.x + 40) * 3 - d / 2)
    const v = py - Math.round((p.y - 38) * 3 - d / 2)
    if (u < 0 || u >= d || v < 0 || v >= d) continue
    if (opaque(p.id, (u + 0.5) / d, (v + 0.5) / d)) return p.id
  }
  return ''
}

// Keep the complete forecast in the explorer. Only the street has a rider budget.
// Take a prefix of the actual packing order (including nonce dependencies), then
// fill spare sidewalk places by effective tip. Never slice a relay delta.
export const streetCapacity = 3000

// Include static cabin tiles beyond the walker budget, without counting
// the animated subset twice.
export function ethStreetCount({ pool, buses }) {
  let total = pool.ids.length
  for (const b of buses) if (b.ids) total += b.count - b.ids.length
  return total
}

// Six maximally falling base fees. Compare the cap, never the priority tip.
// Only the display is pruned. Keep the original block counts and loads.
function streetCandidates(pool, base, pins) {
  const floor = base * (7 / 8) ** 6
  const blocked = new Map()
  const hidden = new Set()
  const pinned = (r) => pins.has(r.id) || pins.has(r.from) || pins.has(r.to)
  const now = pool.at / 1000
  // The combined feed expires unrefreshed evidence at each successful
  // snapshot. A retained row can be much older than its latest observation.
  // Trust that sweep only while the five-minute baseline is current.
  const baselineAge = pool.at - pool.snapshotAt
  const swept = pool.source === 'publicnode' && baselineAge >= 0 && baselineAge < 360000
  for (const r of pool.rows) {
    const cap = r.cap ?? r.fee
    const age = r.seen > 0 ? now - r.seen : 0
    const staleBid = cap < base && age >= 900 && !(swept && r.accountNonce != null)
    if (cap < floor || staleBid || age >= 86400 || r.waitReason === 'limit') {
      if (!pinned(r)) hidden.add(r.id)
      if (r.from) {
        const key = r.from.toLowerCase()
        blocked.set(key, Math.min(blocked.get(key) ?? Infinity, r.nonce ?? 0))
      }
    }
  }
  // A high cap on a later nonce cannot rescue a hidden predecessor.
  if (blocked.size) {
    for (const r of pool.rows) {
      if (r.from && r.nonce > blocked.get(r.from.toLowerCase()) && !pinned(r)) hidden.add(r.id)
    }
  }
  return { hidden, pinned }
}

// Keep the nearest unresolved nonces visible across short feed delays.
// Limit only these blocked rows, never the ready queue or block forecasts.
function streetQueue(pool, selected, hidden, pinned) {
  const waiting = []
  const blocked = []
  const distance = (row) => (row.nonce ?? 0) - row.accountNonce
  for (const row of pool.rows) {
    if (selected.has(row.id) || hidden.has(row.id)) continue
    if (pinned(row)) {
      waiting.push(row)
      continue
    }
    const age = row.seen > 0 ? pool.at / 1000 - row.seen : undefined
    if (row.waitReason === 'nonce' || (row.waitReason === 'fee' && distance(row) > 0)) {
      if (age < 360 && distance(row) <= 6) blocked.push(row)
    } else if (age == null || age < 900) waiting.push(row)
  }
  if (blocked.length > 400) {
    blocked.sort((a, b) => distance(a) - distance(b) || b.seen - a.seen)
    blocked.length = 400
  }
  return waiting.concat(blocked)
}

/** @param {string[]} [watch] */
export function streetInventory(chain, pool, buses, base, watch = []) {
  if (chain !== 'eth') return { pool, buses }
  const nextBase = pool.nextBaseFee ?? buses[0]?.base ?? base
  const { hidden, pinned } = streetCandidates(pool, nextBase, new Set(watch))
  const selected = new Set()
  const fleet = []
  let empty = 0
  for (const bus of buses) {
    const room = streetCapacity - selected.size
    if (!room) break
    const visible = hidden.size ? bus.ids.filter((id) => !hidden.has(id)) : bus.ids
    const ids = visible.slice(0, room)
    // Filtering can leave a long run of ghost blocks. Keep short fee gaps
    // at their real heights and let later riders wait on the sidewalk.
    empty = ids.length ? 0 : empty + 1
    if (hidden.size && empty > 2) break
    for (const id of ids) selected.add(id)
    // The sign and gauge still describe the whole block.
    fleet.push(ids.length === bus.count ? bus : { ...bus, ids })
  }
  while (fleet.length && !fleet[fleet.length - 1].ids.length) fleet.pop()
  if (selected.size < streetCapacity) {
    const waiting = streetQueue(pool, selected, hidden, pinned)
    if (selected.size + waiting.length === pool.rows.length && pool.rows.length <= streetCapacity)
      return { pool, buses }
    if (selected.size + waiting.length > streetCapacity) {
      const rank = byPriority(nextBase, pool.policy)
      waiting.sort((a, b) => Number(pinned(b)) - Number(pinned(a)) || rank(a, b))
    }
    for (const row of waiting) {
      if (selected.size === streetCapacity) break
      selected.add(row.id)
    }
  }
  const rows = pool.rows.filter((r) => selected.has(r.id))
  return { pool: { ...pool, rows, ids: rows.map((r) => r.id) }, buses: fleet }
}
