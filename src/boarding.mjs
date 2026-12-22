import { busCenter, threshold, approachX } from './streetLayout.mjs'
import { transactionScale, pace } from './encoding.mjs'
import { fromMarket, along, cubicPath, footsteps, identity, doorLead } from './crowd.mjs'
import { cabinSpot } from './motion.mjs'
import { mix, clamp } from './model.mjs'
import { boardFrom, doorScale, smooth } from './fleet.mjs'

export const BUS_X = busCenter
export const cabinBounds = { halfWidth: 39, top: 39, bottom: 245 }
const door = { x: threshold - busCenter, y: 64 }

// These are confirmed rows absent from the last pending manifest. Only
// limit animated entrances. The block map retains every transaction.
export function confirmationEntrances(block, previousIds, watch, slots, originFor) {
  const limit = Math.min(24, slots)
  if (limit <= 0) return []
  const known = new Set(previousIds)
  const pinned = new Set(watch)
  const direct = [],
    related = [],
    rest = []
  for (const [rank, row] of block.rows.entries()) {
    if (known.has(row.id)) continue
    if (pinned.has(row.id)) direct.push(rank)
    else if (pinned.has(row.from) || pinned.has(row.to)) related.push(rank)
    else rest.push(rank)
  }
  const chosen = direct.concat(related).slice(0, limit)
  const count = Math.min(limit - chosen.length, rest.length)
  for (let i = 0; i < count; i++) {
    chosen.push(rest[Math.floor(((i + 0.5) * rest.length) / count)])
  }
  return chosen.map((rank) => {
    const rider = block.rows[rank]
    const seed = identity(rider.id)
    const door = originFor(rider)
    // Distant shops would keep the whole convoy waiting off screen.
    const nearby = door?.aisleY != null && door.aisleY < 390
    const last = {
      ...(nearby
        ? { ...door, walked: 0 }
        : { x: approachX(0.1 + (seed % 69) / 100), y: 120 + ((seed >>> 9) % 187) }),
      ...footsteps(1, 0, 0, seed, false),
      scale: 1,
      alpha: 1,
    }
    const plan = boardingPlan(last, seed, block.rows.length, rider, rank, block.baseFee)
    return {
      walker: { rider, seed, last },
      plan,
      delay: (nearby ? doorLead : 0) + (seed % 321) / 1000,
      atConfirmation: true,
    }
  })
}

// Live and cached riders share their face, scale and final location.
/** @param {any} [row] @param {number} [rank] */
export function seat(seed, count, row = undefined, rank = undefined, extra = 0) {
  const spot = cabinSpot(seed % 100003)
  const size = Math.max(6, Math.min(31, Math.round(255 / Math.sqrt(Math.max(count, 1)))))
  const diameter = size * transactionScale(row)
  // Walk the cabin width in a low-discrepancy sequence. Adjacent fee ranks
  // occupy different parts of the aisle. The ID adds a little irregularity.
  const { halfWidth, top, bottom } = cabinBounds
  const u = spot.x / 55 + 0.5,
    v = (spot.y - 52) / 179
  const across = rank == null ? u : (rank * 0.61803398875 + 0.33 + 0.21 * u) % 1
  const along = rank == null ? v : (rank + 0.5) / Math.max(count, 1)
  // Leave room for the visible radius of a head at the walls, not a
  // constant inset on every block. A crowded room clips at its boundary.
  const inset = size * 0.14
  const x = (across - 0.5) * (halfWidth - inset) * 2
  const stagger = rank == null ? 0 : (v - 0.5) * size * 0.53
  const y = Math.min(
    bottom - inset,
    Math.max(top + inset, mix(top + inset, bottom - inset, along) + stagger),
  )
  return { x, y: confirmedY(y, -extra), diameter }
}

// Plan only the passengers actually crossing from the sidewalk, once per block.
/** @param {any} [row] @param {number} [rank] @param {number} [base] */
export function boardingPlan(start, seed, count, row, rank, base, extra = 0) {
  const speed = pace(row, base)
  const marketPath =
    start.walked != null && start.aisleY != null
      ? fromMarket(start, { x: threshold, y: 185 }, seed, true)
      : undefined
  const enter = marketPath
    ? marketPath.length / (170 + 160 * speed)
    : boardFrom(start.x, start.y, 0, seed, speed).duration
  const end = seat(seed, count, row, rank, extra)
  const aisle = (seed % 15) - 7
  const path = cubicPath(door, end, -18, door.y, aisle, mix(door.y, end.y, 0.84))
  const duration = 0.12 + path.length / (142 + 160 * speed)
  const stride = marketPath
    ? start.walked + marketPath.length
    : boardFrom(start.x, start.y, enter, seed, speed).distance
  return { path, end, duration, marketPath, enter, stride, seed, speed }
}
export function cabinPose(plan, age, busY, streetDiameter, motion) {
  const { path, end, duration, stride, seed, speed } = plan
  const t = clamp(age / duration)
  if (t >= 1)
    return {
      x: BUS_X + end.x,
      y: busY + end.y,
      alpha: 1,
      scale: end.diameter / streetDiameter,
      frame: 0,
      flip: false,
      swing: 0,
      lift: 0,
      lean: 0,
      stretch: 1,
    }
  const p = along(path, t)
  const gait = footsteps(p.dx, p.dy, stride + p.distance, seed, motion && t < 0.98)
  return {
    x: BUS_X + p.x,
    y: busY + p.y,
    alpha: 1,
    scale: mix(
      doorScale(streetDiameter),
      end.diameter / streetDiameter,
      smooth(p.distance / Math.min(path.length, 26)),
    ),
    ...gait,
  }
}

// Project seat centres into a shorter cabin without stretching the art.
export function confirmedY(y, trim) {
  const { top, bottom } = cabinBounds
  return y - trim * ((y - top) / (bottom - top))
}
