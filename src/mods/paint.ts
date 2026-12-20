import type { Companion } from './types'
export function drawCompanion(ctx: CanvasRenderingContext2D, art: Companion) {
  for (const [kind, color, ...xy] of art.shapes) {
    ctx.fillStyle = color
    ctx.beginPath()
    if (kind === 'oval') ctx.ellipse(xy[0], xy[1], xy[2], xy[3], 0, 0, Math.PI * 2)
    else {
      ctx.moveTo(xy[0], xy[1])
      for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1])
      ctx.closePath()
    }
    ctx.fill()
  }
}
export function companionCanvas(art: Companion) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.scale(3, 3)
  drawCompanion(ctx, art)
  return canvas
}
