// All positions are local to the left-hand street. The other street mirrors
// the entire scene (including faces). Evaluate from the clock so seeks are exact.
import { clamp, mix } from './model.mjs'
export const POOL = 116
export const DOOR_Y = 185
import { addresses, doorway } from './venues.mjs'
export const houses = addresses
const smooth = (t) => {
  const u = clamp(t)
  return u * u * (3 - 2 * u)
}
const fract = (x) => x - Math.floor(x)
const walk = [0, 1, 0, 2]
export function route(index, rider, confirmed, chain = 'eth') {
  const seed = index + 1
  const house = confirmed ? doorway(chain, rider) : index % 4 === 0 ? Math.floor(index / 4) % 2 : -1
  const urgency = clamp(Math.log1p(rider.fee) / 5)
  return {
    house,
    lane: fract(seed * 0.61803399),
    beat: fract(seed * 0.38123 + seed * seed * 0.017),
    // Premium passengers can merge closer to the front, without changing block order.
    merge:
      house < 0
        ? 70 + fract(seed * 0.279) * 20
        : 9 + fract(seed * 0.717) * 55 * (1 - urgency * 0.62),
    speed: 112 + urgency * 75 + fract(seed * 0.192) * 20,
  }
}
export function arrival(s, i, confirmed) {
  const step = confirmed ? 0.22 : (s.period - 3) / s.capacity
  const offset = s.boarded + i + 1
  const futureStops = confirmed ? 0 : Math.floor((offset - 1) / s.capacity)
  return {
    remaining: offset * step + futureStops * 3 - s.phase,
    spacing: confirmed ? step : step + 3 / s.capacity,
  }
}
// People move in short independent surges. The wave function is monotonic,
// so an advancing rider never reverses just because another row shuffled.
function queue(r, rank) {
  const burst = 5 + 2 * r.lane
  const wave = rank / burst + r.beat
  const stride = burst * (Math.floor(wave) + smooth(fract(wave) / 0.6) - r.beat)
  const d = mix(rank, stride, smooth((rank - 2) / 6))
  // Let the line wind across the sidewalk. A short taper at the door
  // leaves room for side-by-side conversations farther down the street.
  const width = 136 * (1 - Math.exp(-d / 5.8))
  const sweep = Math.sin(d * 0.18 + r.beat * 3) * 0.065
  return {
    x: 293 - width * (0.065 + 0.87 * r.lane + sweep),
    y: DOOR_Y + d * 6.1 + smooth(d / 4) * (r.beat - 0.5) * 12,
  }
}
// A separate curve for every rider. Cache distance samples so the long and
// short bends have the same walking speed even when scrubbing backwards.
const approaches = new WeakMap()
function approach(r, h) {
  const cached = approaches.get(r)
  if (cached?.height === h) return cached
  const dest = queue(r, r.merge)
  const door = r.house >= 0
  const x = door ? 97 : 146 + 143 * r.beat
  const y = door ? 170 + 210 * r.house : Math.max(h + 48, dest.y + 130)
  const bend = fract(r.beat * 13.17)
  const ax = door ? 146 + bend * 26 : mix(x, 150 + 136 * bend, 0.55)
  const ay = door ? y : y - (y - dest.y) * 0.43
  const bx = door ? mix(146, dest.x, 0.12 + 0.65 * r.beat) : mix(151 + 136 * r.lane, dest.x, 0.52)
  const by = door ? mix(y, dest.y, 0.78 + 0.2 * bend) : dest.y + 38 + 36 * bend
  const samples = [{ x, y, length: 0 }]
  let length = 0
  for (let i = 1; i <= 32; i++) {
    const t = i / 32,
      u = 1 - t
    const cubic = (a, b, c, d) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d
    const px = cubic(x, ax, bx, dest.x),
      py = cubic(y, ay, by, dest.y)
    length += Math.hypot(px - samples[i - 1].x, py - samples[i - 1].y)
    samples.push({ x: px, y: py, length })
  }
  const result = { height: h, samples, length }
  approaches.set(r, result)
  return result
}
export function point(r, remaining, spacing, h) {
  // Curb to bus. Start full size, fit between the doors, vanish under the roof.
  if (remaining <= 0.56) {
    const t = clamp(1 - remaining / 0.56)
    return {
      x: mix(293, 370, t),
      y: DOOR_Y,
      scale: 1 - 0.64 * smooth((t - 0.25) / 0.72),
      alpha: 1 - smooth((t - 0.8) / 0.2),
      stage: 'boarding',
    }
  }
  const rank = (remaining - 0.56) / spacing
  if (rank <= r.merge) return { ...queue(r, rank), scale: 1, alpha: 1, stage: 'queue' }
  const left = (rank - r.merge) * spacing * r.speed
  if (left > h + 500) return null
  const { samples, length } = approach(r, h)
  const distance = length - left
  if (distance < 0) return null
  let lo = 0,
    hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid].length < distance) lo = mid
    else hi = mid
  }
  const a = samples[lo],
    b = samples[hi]
  const t = (distance - a.length) / (b.length - a.length)
  const exit = r.house >= 0 ? clamp(distance / 33) : 1
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    scale: 0.34 + 0.66 * smooth(exit),
    alpha: smooth(exit / 0.3),
    stage: exit < 1 ? 'exit' : 'approach',
  }
}
export function pose(r, remaining, spacing, h, motion) {
  const p = point(r, remaining, spacing, h)
  if (!p) return null
  const next = point(r, remaining - 0.012, spacing, h)
  const dx = next.x - p.x,
    dy = next.y - p.y
  const velocity = Math.hypot(dx, dy) / 0.012
  // Glance around only in the middle of a full stop. Face forward again
  // before taking a step. Most pauses keep the previous direction.
  if (p.stage === 'queue' && velocity === 0 && r.beat < 0.65) {
    const wave = (remaining - 0.56) / (spacing * (5 + 2 * r.lane)) + r.beat
    if (fract(wave) > 0.67 && fract(wave) < 0.94 && Math.floor(wave) % 2 === 0) {
      const side = r.beat > 0.35
      return { ...p, frame: side ? 6 : 0, flip: side, lift: 0, lean: 0, stretch: 1 }
    }
  }
  const side = p.stage === 'boarding' || Math.abs(dx) > Math.abs(dy)
  const base = side ? 6 : dy < 0 || p.stage === 'queue' ? 3 : 0
  const walking = motion && velocity > 3
  const beat = fract(r.beat - remaining * 1.65)
  const frame = base + (walking ? walk[Math.floor(beat * 4)] : 0)
  const lift = walking ? Math.min(2, velocity / 55) * Math.sin(beat * 2 * Math.PI) ** 2 : 0
  const lean = walking ? 0.045 * Math.sin(beat * 2 * Math.PI) : 0
  return {
    ...p,
    frame,
    lean,
    stretch: 1 + lift * 0.013,
    flip: p.stage === 'boarding' || (side && dx > 0),
    lift,
  }
}

// A low-discrepancy sequence spreads riders across the cabin without rows.
// Destinations depend on boarding order only, so late arrivals never move others.
export function cabinSpot(i) {
  const u = fract(0.754877666 * (i + 1) + 0.09 * fract(i * i * 0.291)),
    v = fract(0.569840296 * (i + 1) + 0.035 * fract(i * i * 0.673))
  return { x: (u - 0.5) * 55, y: 52 + 179 * v, size: 0.85 + 0.25 * fract(i * 0.35671) }
}
