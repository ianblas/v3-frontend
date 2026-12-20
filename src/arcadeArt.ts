// Primitives for the cached scenery. All variation is seeded so a market
// redraw or a change of viewport doesn't change the architecture.
export function painter(g: CanvasRenderingContext2D, seed: number, matrix = false) {
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function rect(x: number, y: number, w: number, h: number, color: string, r = 0) {
    g.fillStyle = color
    if (!r) return g.fillRect(x, y, w, h)
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fill()
  }
  function oval(x: number, y: number, w: number, h: number, color: string, angle = 0) {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    g.fill()
  }
  function poly(color: string, ...points: number[]) {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.fill()
  }
  function leaves(x: number, y: number, r: number) {
    const dark = matrix ? '#084626' : '#285844'
    const mid = matrix ? '#107542' : '#477940'
    const light = matrix ? '#33ae6b' : '#75a84d'
    oval(x, y, r, r * 0.83, dark)
    for (let j = 0; j < 7; j++) {
      const a = j * 0.897
      oval(
        x + Math.cos(a) * r * 0.64,
        y + Math.sin(a) * r * 0.55,
        r * (0.33 + random() * 0.17),
        r * 0.41,
        j < 3 ? dark : mid,
      )
    }
    oval(x - r * 0.18, y - r * 0.21, r * 0.66, r * 0.58, mid)
    oval(x - r * 0.34, y - r * 0.45, r * 0.4, r * 0.29, light, -0.42)
  }
  function lamp(x: number, y: number, r: number) {
    rect(x - 0.48, y - r * 1.8, 1, r * 1.9, matrix ? '#084427' : '#2d2923')
    oval(x, y + 1, r * 0.65, r * 0.5, matrix ? '#c3ffcb' : '#fff6bc')
    oval(x, y, r, r * 0.24, matrix ? '#8cffa3' : '#edb35b')
    poly(
      matrix ? '#146943' : '#393535',
      x - r,
      y,
      x - r * 0.42,
      y - r * 0.85,
      x + r * 0.42,
      y - r * 0.85,
      x + r,
      y,
    )
    poly(
      '#ffffff36',
      x - r * 0.84,
      y - 0.3,
      x - 0.32 * r,
      y - r * 0.79,
      x + 0.1 * r,
      y - r * 0.79,
      x - 0.24 * r,
      y - 0.4,
    )
  }
  return { rect, oval, poly, leaves, lamp, random }
}
