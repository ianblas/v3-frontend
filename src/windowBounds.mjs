// Work from the original pointer-down bounds so reversing a drag never accumulates rounding errors.
const margin = 6
const minWidth = 310
const minHeight = 190
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

export function fitWindow(r, width, height) {
  const w = clamp(r.w, minWidth, width - 2 * margin)
  const h = clamp(r.h, minHeight, height - 2 * margin)
  return {
    x: clamp(r.x, margin, width - w - margin),
    y: clamp(r.y, margin, height - h - margin),
    w,
    h,
  }
}

export function dragWindow(r, edge, dx, dy, width, height) {
  if (!edge) return fitWindow({ ...r, x: r.x + dx, y: r.y + dy }, width, height)
  const right = r.x + r.w,
    bottom = r.y + r.h
  const x = edge.includes('w') ? clamp(r.x + dx, margin, right - Math.min(minWidth, r.w)) : r.x
  const y = edge.includes('n') ? clamp(r.y + dy, margin, bottom - Math.min(minHeight, r.h)) : r.y
  const w = edge.includes('e') ? clamp(r.w + dx, minWidth, width - x - margin) : right - x
  const h = edge.includes('s') ? clamp(r.h + dy, minHeight, height - y - margin) : bottom - y
  return { x, y, w, h }
}

// Include the pointer above the ring. The window's saved bounds stay intact.
export function coversMarker(rect, marker) {
  const r = marker.radius
  return (
    r > 0 &&
    rect.x < marker.x + r &&
    rect.x + rect.w > marker.x - r &&
    rect.y < marker.y + r &&
    rect.y + rect.h > marker.y - 2 * r
  )
}
