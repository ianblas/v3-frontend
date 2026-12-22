import { curbX, threshold, queueEdge } from './streetLayout.mjs'
import { clamp } from './model.mjs'
// All dimensions are street coordinates. Bus art extends from -8 to +291
// including its shadow. One pitch leaves 35 px between adjacent bodies.
export const PITCH = 334
// Reserve maximum pitch even when the three-section train is lightly loaded.
// Only the carriages extend, so the entrance and following stops stay fixed.
export const extension = (chain, load = 1) =>
  chain === 'bch' ? 540 + Math.round(120 * smooth(load)) : 0

// Keep at least one readable map. The side ruler, not the map, measures bytes.
export function occupiedExtra(extra, load) {
  return extra > 0 ? Math.max(0, Math.round((206 + extra) * clamp(load)) - 206) : 0
}
export const STOP = 121
// The pointer may be stationary while the underlying vehicle changes.
export function overBus(mouseY, top, trim = 0) {
  return mouseY >= top - 7 && mouseY <= top + 290 - trim
}
export const smooth = (t) => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export function fleet(age, extra = 0) {
  // Close doors first. The entire convoy follows the lead bus's displacement.
  // The derivative of advance with respect to travel never exceeds one.
  const travel = 3 * clamp((age - 0.38) / 2.05) ** 3
  const advance = 1 - (1 - travel / 3) ** 3
  return {
    leaving: STOP - travel * PITCH,
    front: STOP + (1 - advance) * (PITCH + extra),
    departing: travel < 1.25,
    brakes: travel === 0 || advance > 0.72,
    doors: smooth((advance - 0.96) / 0.04),
    closing: 1 - smooth(age / 0.31),
    signal: age < 0.32 || age > 3.34 ? 0 : travel < 0.61 ? 2 : 1,
  }
}
// One shared displacement also prevents intersections in synthetic playback.
export function demoFleet(depart, gap) {
  const v = smooth((depart - 0.1) / 0.9)
  return [STOP - gap * v, STOP + gap * (1 - v)]
}

// Bend into the step at the door without a right angle at the curb. A
// different bend and reaction time per rider keeps groups from marching
// in lockstep while the last few pixels align with the bus interior.
// Finish sizing and centering before the outer step, in either direction.
const landingX = threshold - 13
export function doorAlignment(x) {
  return smooth((x - curbX + 14) / (landingX - curbX + 14))
}
export function doorwayY(x, y, center) {
  return y + (center - y) * doorAlignment(x)
}
export function doorScale(diameter, x = threshold) {
  const fit = Math.min(1, 27 / diameter)
  return 1 - (1 - fit) * smooth((x - curbX) / (landingX - curbX))
}
export function boardFrom(x, y, elapsed, seed, speed = 0, diameter = 34) {
  const start = (1 - speed) * 0.54
  const ax = x + (curbX - x) * (0.14 + (seed % 71) / 115)
  const ay = y + (185 - y) * 0.69
  const bx = queueEdge - 19 + (seed % 35)
  const length = Math.hypot(curbX - x, 185 - y) + threshold - curbX
  const duration = start + length / (170 + 160 * speed)
  const t = clamp((elapsed - start) / (duration - start)),
    u = 1 - t
  const px = x * u ** 3 + 3 * ax * u * u * t + 3 * bx * u * t * t + threshold * t ** 3
  const py = y * u ** 3 + 3 * ay * u * u * t + 185 * t * t * (3 - 2 * t)
  const dx = (ax - x) * u * u + 2 * (bx - ax) * u * t + (threshold - bx) * t * t
  const dy = (ay - y) * u * u + 2 * (185 - ay) * u * t
  return {
    x: px,
    y: doorwayY(px, py, 185),
    dx,
    dy,
    distance: length * t,
    scale: doorScale(diameter, px),
    alpha: 1,
    duration,
  }
}
// A shorter forecast must never send a bus down the road in reverse.
// Keep forward travel and visibility on separate clocks. A quick return
// reuses the slot at its last position and restores its opacity.
export function tailTransitions() {
  const slots = []
  const opacity = (s, now) => s.alphaFrom + (s.to - s.alphaFrom) * smooth((now - s.changed) / 0.38)
  return (rows, now, headChanged = false) => {
    if (headChanged) slots.shift()
    for (let i = 0; i < Math.max(slots.length, rows.length); i++) {
      const target = Number(i < rows.length)
      const s =
        slots[i] ??
        (slots[i] = { start: now, progress: 0, changed: now, alphaFrom: 0, to: 1, row: rows[i] })
      s.alpha = opacity(s, now)
      if (s.to !== target) {
        s.alphaFrom = s.alpha
        s.changed = now
        s.to = target
      }
      if (target) s.row = rows[i]
      s.progress = smooth((now - s.start) / 1.4)
    }
    while (slots.length && slots.at(-1).alpha === 0 && !slots.at(-1).to) slots.pop()
    return slots
  }
}
// Entry distance stays in world units when viewport size or style changes.
export function vehicleY(front, index, progress, pitch = PITCH) {
  return front + index * pitch + (1 - progress) * pitch * 2.5
}

// Shorten only the cabin once the last walker is inside. Keep both
// doorways and the cab clear even for a block with no transactions.
export function confirmedTrim(block, age = Infinity, extra = 0) {
  if (!(block.limit > 0) || !Number.isFinite(block.used)) return 0
  return (
    Math.round((extra + 96 * (1 - clamp(block.used / block.limit))) * smooth((age - 0.14) / 0.42)) -
    extra
  )
}
