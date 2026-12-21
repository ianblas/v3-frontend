import test from 'node:test'
import assert from 'node:assert/strict'
import { footsteps } from '../src/crowd.mjs'
import { route, sidewalkPose } from '../src/site/sidewalk.mjs'
import { applyWalkPose } from '../src/walkPose.mjs'
import { gaits } from '../src/passengerV3.mjs'

test('both pavements use the street walk cycle and clear the curb at every depth', () => {
  for (const side of [-1, 1]) {
    for (let i = 0; i < (side < 0 ? 10 : 7); i++) {
      const path = route(side, i, 473 * i)
      for (let t = 0; t < 90; t += 0.25) {
        const { x, y, z, pose } = sidewalkPose(path, t, true)
        // Allow half a full-size walker between the center and the outer edge.
        assert.ok(side * x - 43 / z > (y * (820 + 38)) / 342)
        assert.deepEqual(pose, footsteps(path.dx, path.dy, path.speed * t, path.seed, true))
        if (pose.frame >= 6) assert.equal(pose.flip, path.dy * side > 0)
      }
    }
  }
})
test('feet alternate continuously while the walking body follows its individual gait', () => {
  const body = {}
  const feet = [-1, 1].map((sign) => ({ sign, foot: {} }))
  const gait = gaits[2]
  for (const mirror of [-1, 1]) {
    for (const distance of [12, 36]) {
      const pose = footsteps(mirror, 0, distance, 0, true)
      applyWalkPose(pose, gait, 64, body, feet)
      assert.equal(body.rotation, pose.lean * gait[1])
      assert.equal(body.y, -pose.lift * gait[2] - (pose.stretch - 1) * 14)
      assert.equal(feet[0].foot.x, -feet[1].foot.x)
      assert.equal(feet[0].foot.rotation, -feet[1].foot.rotation)
      assert.equal(feet[1].foot.y < feet[0].foot.y, distance === 12)
    }
  }
  const still = sidewalkPose(route(1, 2, 19), 4, false).pose
  applyWalkPose(still, gait, 43, body, feet)
  assert.ok(!body.y && !body.rotation && feet[0].foot.y === feet[1].foot.y)
})
