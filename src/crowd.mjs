import { marketExitX, queueEdge, sidewalkCenter } from './streetLayout.mjs'
// Passenger motion in street coordinates. The clock is the only source of
// animation time, including start delays, footfalls and glances.
import { clamp, mix } from './model.mjs'
import { smooth } from './fleet.mjs'
import { DOOR_Y, POOL } from './motion.mjs'

// Mix both ends of the ID. Some nodes enumerate Bitcoin IDs by their suffix.
export function identity(id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return (h ^ (h >>> 16)) >>> 0
}
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Pick the most open spot in a short stretch of sidewalk. Neighbours can
// overlap while walking, but a resting rider should still have a visible face.
export function sidewalk(seed) {
  const rand = random(seed)
  const stops = [
    { x: queueEdge, y: DOOR_Y },
    { x: queueEdge - 32, y: DOOR_Y + 6 },
  ]
  for (let i = 2; i < POOL; i++) {
    let best = -Infinity,
      spot
    const middle = DOOR_Y + 18 + i * 5.35
    for (let j = 0; j < 48; j++) {
      const y = Math.max(DOOR_Y - 4, middle + rand() * 80 - 40)
      const edge = marketExitX + 14 + Math.max(0, 50 - (y - DOOR_Y) * 0.67) + Math.sin(y / 33) * 9
      const x = mix(edge, queueEdge, rand())
      let roomSquared = 35 * 35
      for (let k = Math.max(0, i - 23); k < i; k++) {
        const p = stops[k]
        const dx = p.x - x,
          dy = (p.y - y) * 1.1
        roomSquared = Math.min(roomSquared, dx * dx + dy * dy)
      }
      const score = Math.sqrt(roomSquared) - Math.abs(y - middle) * 0.16
      if (score > best) {
        best = score
        spot = { x, y }
      }
    }
    stops.push(spot)
  }
  return stops
}

// A rider runs a little faster in the clear, then takes short steps to stop.
// Integrating distance along the curve keeps feet from sliding on sharp bends.
export function pathBetween(start, end, seed, fromHouse = false) {
  const rand = random(seed)
  const dx = end.x - start.x,
    dy = end.y - start.y
  const bend = (rand() - 0.5) * Math.min(104, Math.hypot(dx, dy) * 0.64)
  const bound = (x) => Math.max(marketExitX + 3, Math.min(queueEdge + 4, x))
  const ax = fromHouse ? marketExitX + 12 : bound(start.x + 0.16 * dx + bend)
  const ay = fromHouse ? start.y : start.y + 0.36 * dy
  const bx = bound(end.x - 0.27 * dx - bend * 0.53)
  const by = end.y - 0.18 * dy
  return cubicPath(start, end, ax, ay, bx, by, fromHouse)
}
export function cubicPath(start, end, ax, ay, bx, by, fromHouse = false) {
  const points = [{ x: start.x, y: start.y, d: 0 }]
  let length = 0
  for (let i = 1; i <= 24; i++) {
    const t = i / 24,
      u = 1 - t
    const cubic = (a, b, c, d) => a * u ** 3 + 3 * b * u * u * t + 3 * c * u * t * t + d * t ** 3
    const x = cubic(start.x, ax, bx, end.x),
      y = cubic(start.y, ay, by, end.y)
    length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y)
    points.push({ x, y, d: length })
  }
  return { points, length, fromHouse }
}
// Exit through the opening, curve under the neighboring booths, then
// merge into the sidewalk. Arc lengths keep the walking speed continuous.
export function fromMarket(start, end, seed, bus) {
  const exit = { x: marketExitX, y: start.aisleY ?? start.y + 17 }
  const radius = Math.min(7, exit.y - start.y, exit.x - start.x)
  const turn = { x: start.x + radius, y: exit.y }
  const aisle = cubicPath(start, turn, start.x, exit.y - radius * 0.5, start.x, exit.y, true)
  aisle.length += exit.x - turn.x
  aisle.points.push({ ...exit, d: aisle.length })
  const street = bus
    ? cubicPath(exit, end, 202 + (seed % 41), exit.y, queueEdge - 67 + (seed % 76), end.y, true)
    : pathBetween(exit, end, seed, true)
  return {
    points: [
      ...aisle.points,
      ...street.points.slice(1).map((p) => ({ ...p, d: p.d + aisle.length })),
    ],
    length: aisle.length + street.length,
    aisleY: exit.y,
    walked: start.walked ?? 0,
    fromHouse: true,
  }
}
export function along(path, t) {
  const { points, length } = path
  const u = clamp(t)
  // Cruise for most of the walk, brake over the final quarter.
  const distance = (length * (u - 2 * Math.max(0, u - 0.75) ** 2)) / 0.875
  let low = 0,
    high = points.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (points[mid].d < distance) low = mid
    else high = mid
  }
  const a = points[low],
    b = points[high],
    f = (distance - a.d) / (b.d - a.d || 1)
  return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), distance, dx: b.x - a.x, dy: b.y - a.y }
}

export function footsteps(dx, dy, distance, seed, motion) {
  const side = Math.abs(dx) > Math.abs(dy)
  const stride = 24 + (seed % 7)
  const beat = (distance / stride + (seed % 11) / 11) % 2
  const swing = motion ? Math.sin(beat * Math.PI) : 0
  const lift = swing * swing
  return {
    frame: (side ? 6 : dy < 0 ? 3 : 0) + (motion && lift > 0.26 ? (beat < 1 ? 1 : 2) : 0),
    flip: side && dx > 0,
    swing,
    lift: 1.35 * lift,
    lean: 0.055 * swing + (side && motion ? Math.sign(dx) * 0.043 : 0),
    stretch: 1 + lift * 0.014,
  }
}
// House walkers start after the doors part. A second exit holds both
// leaves open while the last walker clears the threshold.
export const doorLead = 0.16
export const doorDuration = 0.52
export function doorOpening(age) {
  return smooth(1 + age / doorLead) * (1 - smooth((age - 0.24) / (doorDuration - 0.24)))
}
export function walking(path, t, seed, motion) {
  const p = along(path, t)
  const walked = p.distance + (path.walked ?? 0)
  const growth = path.fromHouse ? smooth(walked / 37) : 1
  return {
    x: p.x,
    y: p.y,
    scale: 0.34 + 0.66 * growth,
    alpha: path.fromHouse ? smooth(walked / 12) : 1,
    ...(path.aisleY != null && p.x < marketExitX ? { aisleY: path.aisleY, walked } : {}),
    ...footsteps(p.dx, p.dy, walked, seed, motion),
  }
}

export function waiting(dest, age, seed, motion, watchDoor) {
  const phase = age * (0.86 + (seed % 29) * 0.012)
  const breath = motion ? Math.sin(phase * 3.1 + (seed % 127)) : 0
  const cycle = 7 + (seed % 6)
  const u = (phase + ((seed % 79) / 79) * cycle) % cycle
  const step = motion ? smooth(age / 0.45) * (smooth(u / 0.65) - smooth((u - 3.6) / 0.65)) : 0
  const offset = (seed & 16 ? 1 : -1) * (6 + (seed % 6))
  const x = dest.x + offset * step,
    y = dest.y + (((seed >>> 4) % 11) - 5) * step
  const moving = step > 0 && step < 1 && age > 0.45
  const look = watchDoor && dest.y < 335
  const side = look || (motion && u > 1.15 && u < 3.3) || seed % 7 === 0
  const face = side ? 6 : seed % 6 === 2 ? 3 : 0
  const glance = {
    frame: face,
    flip: look || dest.x < sidewalkCenter,
    swing: 0,
    lift: breath * 0.24,
    lean: breath * 0.012,
    stretch: 1 + breath * 0.008,
  }
  const gait = moving
    ? footsteps(u < 1 ? offset : -offset, 0, step * Math.abs(offset), seed, true)
    : glance
  return { x, y, scale: 1, alpha: 1, ...gait }
}

// The first stretch uses moving walkers. Further down, reuse its organic
// spacing, skipping the two positions closest to the door.
export function overflowStop(stops, index) {
  const length = stops.length - 2
  const page = Math.floor(index / length)
  const spot = stops[(index % length) + 2]
  return { x: spot.x, y: spot.y + (page + 1) * (length * 5.35 + 54) }
}
export function overflowRange(stops, count, offset, height) {
  // Each resting position is within 40 units of its row, plus idle motion.
  const length = stops.length - 2
  const stride = length * 5.35 + 54
  const firstY = DOOR_Y + 18 + 2 * 5.35 + stride
  function rank(y) {
    const page = Math.floor((y - firstY) / stride)
    return Math.max(
      0,
      page * length + Math.min(length, Math.floor((y - firstY - page * stride) / 5.35)),
    )
  }
  const first = Math.min(count, rank(offset - 84))
  return { first, count: Math.max(0, Math.min(count, rank(offset + height + 84) + 1) - first) }
}
