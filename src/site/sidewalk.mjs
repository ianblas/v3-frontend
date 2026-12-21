import { footsteps } from '../crowd.mjs'

// A walker has a fixed route relative to the pavement. Camera travel changes
// apparent depth but never drives a footstep or reverses a walking direction.
export function route(side, index, seed) {
  const away = index % 2 === 0
  const profile = index % 3 !== 0
  const dx = profile ? (away ? -side : side) : 0
  const dy = away ? -1 : 1
  const start = side < 0 ? 0.69 + index * 0.294 : 1.85 + Math.floor(index / 2) * 0.68
  return { side, dx, dy, start, seed, speed: 65 + (seed % 29), lateral: away ? 816 : 681 }
}

export function sidewalkPose(route, seconds, motion) {
  const { side, dx, dy, start, seed, speed, lateral } = route
  const distance = seconds * speed
  const z = 0.44 + ((start - 0.44 + seconds * 0.096 - (dy * distance) / 1900) % 2.94)
  const offset = lateral + 12 * Math.sin((seed % 127) + distance / 106)
  return {
    z,
    x: (side * offset) / z,
    y: 232 / z,
    alpha: Math.min(1, (3.38 - z) / 0.64),
    pose: footsteps(dx, dy, distance, seed, motion),
  }
}
