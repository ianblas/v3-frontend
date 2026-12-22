import { paintPassenger, traits } from './passengerV3.mjs'

// Expand opaque pixels outwards and remove the original silhouette.
// The transparent center keeps details visible on seats and on the street.
export function outline(mask: HTMLCanvasElement, pad: number, color: string) {
  const border = document.createElement('canvas')
  border.width = mask.width + 2 * pad
  border.height = mask.height + 2 * pad
  const g = border.getContext('2d')!
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    g.drawImage(mask, pad + (pad - 1) * Math.cos(a), pad + (pad - 1) * Math.sin(a))
  }
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = color
  g.fillRect(0, 0, border.width, border.height)
  g.globalCompositeOperation = 'destination-out'
  g.drawImage(mask, pad, pad)
  return border
}

// The outer cut is shared by all IDs of one shape and direction.
// The walking layer adds articulated shoes separately.
const borders = new Map<string, HTMLCanvasElement>()
export function passengerBorder(id: string, pose: number, seated = false, color = '#ffffff') {
  const t = traits(id)
  const key = [
    id === 'monero/isabella' ? id : t.shape < 32 ? 'cut' + t.cut : t.shape,
    t.variant,
    t.accessory,
    pose,
    seated,
    color,
  ].join('/')
  let border = borders.get(key)
  if (!border) {
    const mask = document.createElement('canvas')
    mask.width = mask.height = 96
    const g = mask.getContext('2d')!
    g.scale(1.5, 1.5)
    paintPassenger(g, id, pose, false, seated)
    border = outline(mask, 9, color)
    if (borders.size >= 192) borders.delete(borders.keys().next().value!)
    borders.set(key, border)
  }
  return border
}
export const borderScale = 114 / 96
