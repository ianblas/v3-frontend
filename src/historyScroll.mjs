// Swallow the momentum that brought someone back to live. A fresh pull
// at the stop previews the boundary, then commits to a full block.
export function historyScroll(pitch, margin = 0) {
  let last = -Infinity,
    start = -Infinity,
    effort = 0,
    blocked = false
  return (target, pixels, scale, now, fresh = false) => {
    // Separate mouse wheel notches can be hundreds of milliseconds apart.
    if (fresh || (now - last > 165 && (blocked || now - last > 850))) {
      effort = 0
      blocked = false
      start = now
    }
    last = now
    if (target > 0) {
      if (target + pixels / scale <= 0) blocked = true
      return Math.max(0, target + pixels / scale)
    }
    if (target < 0) {
      if (pixels > 0 && target + pixels / scale >= 0) {
        blocked = true
        return 0
      }
      return target + pixels / scale
    }
    if (pixels >= 0) {
      effort = 0
      return pixels / scale
    }
    if (blocked) return 0
    effort += Math.min(65, -pixels)
    if (effort < 85 || now === start) return 0
    effort = 0
    return -pitch - margin
  }
}
