// Both renderers pass their existing sprite transforms, so the street's
// per-frame loop needs no new objects. Feet stay independent of body lift.
export function applyWalkPose(position, gait, diameter, body, feet) {
  const side = position.frame >= 6
  const step = position.swing * gait[0]
  const reach = side ? 3 + 8 * step : 7
  for (const { foot, sign } of feet) {
    const stride = step * sign
    foot.width = diameter * 0.2
    foot.height = diameter * 0.105
    foot.x = ((sign * reach * diameter) / 64) * (position.flip ? -1 : 1)
    foot.y = ((27 - 3.2 * Math.max(0, stride)) * diameter) / 64
    foot.rotation = side ? stride * 0.24 : 0
  }
  body.rotation = position.lean * gait[1]
  body.y = -position.lift * gait[2] - (position.stretch - 1) * 14
}
