import { fleet, PITCH } from './fleet.mjs'
import { busCenter } from './streetLayout.mjs'

// Same road and camera on both sides of the confirmation line. Allow a
// little more than half a block of clear road before the first stop.
export const handoff = 1.24
const start = fleet(handoff).leaving + 142
export const finishY = -57
export const bayPitch = PITCH
export const firstStop = finishY - 210
export const entryDistance = 60 - firstStop + 142 + 42
export function stopY(index) {
  return firstStop - index * bayPitch
}
export function depotLimit(blocks) {
  return blocks.length ? entryDistance + (blocks.length - 1) * bayPitch : 0
}
export function historyProgress(elapsed) {
  if (elapsed < handoff) return -1
  const t = Math.min(1, (elapsed - handoff) / 1.72)
  // Carry the incoming speed through the handoff, then brake to a stop.
  return t + t * t * (1 - t)
}
export function parkingPose(index, progress) {
  const from = index === 0 ? start : stopY(index - 1)
  const to = stopY(index)
  const t = Math.min(1, Math.max(0, progress))
  return { x: busCenter, y: from + (to - from) * t, scale: 1 }
}
// Trigger on the front bumper, independently of block fullness.
export function crossingPulse(progress) {
  if (progress < 0 || progress >= 1) return 0
  const distance = finishY - (parkingPose(0, progress).y - 149)
  return Math.min(1, Math.max(0, distance / 190))
}
