// 64-unit paper pieces. All constructions share the street cutout, seated
// mask and hover hit test. Feet, the hash scarf and backpack are separate.
// 1 enamel, 3 coat, 4 trim, 6 paper, 7 ink, 8 mint, 9 ice, 10 red,
// 11 pink, 12 gold, 13 shade, 14 inlay, 15 leaf. 16–79 are yarn.
export function pen({ oval: o, box: b, poly: p }, side, back, v) {
  const x = side ? 23 : 32
  function eyes(y, r = 6, m = x, expression = v, spacing = r + 1) {
    if (back) return
    for (const d of side ? [0] : [-1, 1]) {
      const a = m + d * spacing
      if (expression === 2 && d >= 0) {
        p(7, a - r, y + 2, a, y - r * 0.55, a + r, y + 2, a, y + 1)
        continue
      }
      o(a, y, r, r * 1.09, 6)
      const look = side ? -1 : [0, 1, -1, 0][expression]
      o(a + r * (look * 0.38 - d * 0.12), y + (expression === 3 ? 1 : 0), r * 0.32, r * 0.44, 7)
      if (expression === 1) b(a - r, y - r - 1, r * 2, r, 13)
      if (expression === 3)
        p(
          13,
          a - r,
          y - r - 1,
          a + r,
          y - r - 1,
          a + r,
          y - r * 0.4 - d * 2,
          a - r,
          y - r * 0.4 + d * 2,
        )
    }
  }
  function smile(y, m = x, w = 4) {
    if (back) return
    if (v === 1) b(m - w, y, 2 * w, 1.5, 7)
    else if (v === 3) o(m, y, 2, 2.5, 7)
    else p(7, m - w, y - 1, m, y + 1, m + w, y - 1, m + 2, y + 3, m - 2, y + 3)
  }
  function lights(y, center = x, r = 6, color = 8) {
    if (back) return
    for (const d of side ? [0] : [-1, 1]) {
      const a = center + r * d
      if (v === 0) o(a, y, 2.3, 4, color)
      if (v === 1) b(a - 3.5, y - 1, 7, 2.5, color)
      if (v === 2)
        p(
          color,
          a - 4,
          y + 2,
          a - 1,
          y - 3,
          a + 1,
          y - 3,
          a + 4,
          y + 2,
          a + 1,
          y + 2,
          a,
          y,
          a - 1,
          y + 2,
        )
      if (v === 3)
        p(
          color,
          a - 3,
          y - 2 - 2 * d,
          a + 3,
          y - 2 + 2 * d,
          a + 3,
          y + 1 + 2 * d,
          a - 3,
          y + 1 - 2 * d,
        )
    }
  }
  function star(cx, y, r, c = 12) {
    p(
      c,
      cx,
      y - r,
      cx + 1.5,
      y - 1.5,
      cx + r,
      y,
      cx + 1.5,
      y + 1.5,
      cx,
      y + r,
      cx - 1.5,
      y + 1.5,
      cx - r,
      y,
      cx - 1.5,
      y - 1.5,
    )
  }
  function ring(cx, y, r, c, hole, inside) {
    o(cx, y, r, r, c)
    o(cx, y, hole, hole, inside)
  }
  return { o, b, p, x, v, side, back, eyes, smile, lights, ring, star }
}
