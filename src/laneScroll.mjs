import { historyScroll } from './historyScroll.mjs'
import { entryDistance } from './depotLayout.mjs'

// A linked pair shares a destination and one gesture, even if the pointer
// crosses the centre line or one feed has no pending blocks at all.
export function laneScroll() {
  const lanes = [0, 1].map(() => ({
    min: 0,
    max: 0,
    y: 0,
    advance: historyScroll(entryDistance),
  }))
  let last = 0,
    linked = false
  const shared = { min: 0, max: 0, y: 0, advance: historyScroll(entryDistance) }
  const clamp = (range, y) => Math.max(range.min, Math.min(range.max, y))
  function sync() {
    shared.min = Math.min(lanes[0].min, lanes[1].min)
    shared.max = Math.max(lanes[0].max, lanes[1].max)
    shared.y = clamp(shared, shared.y)
  }
  return {
    link(on) {
      if (on === linked) return
      linked = on
      if (on) {
        shared.y = lanes[last].y
        shared.advance = historyScroll(entryDistance)
        sync()
      } else {
        for (const lane of lanes) {
          lane.y = clamp(lane, shared.y)
          lane.advance = historyScroll(entryDistance)
        }
      }
    },
    get linked() {
      return linked
    },
    lane(index) {
      const lane = lanes[index]
      const range = () => (linked ? shared : lane)
      function move(y) {
        last = index
        const r = range()
        r.y = clamp(r, y)
      }
      return {
        bounds(min, max) {
          lane.min = min
          lane.max = max
          if (linked) sync()
          else lane.y = clamp(lane, lane.y)
        },
        get y() {
          return range().y
        },
        get max() {
          return range().max
        },
        get scrollable() {
          return range().min < 0 || range().max > 0
        },
        scroll(amount, scale, now, fresh = false) {
          const r = range()
          move(r.advance(r.y, amount, scale, now, fresh))
        },
        move,
        detach() {
          lane.min = lane.max = lane.y = 0
          lane.advance = historyScroll(entryDistance)
          if (last === index) last = 1 - index
        },
      }
    },
  }
}
