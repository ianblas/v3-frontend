import { Texture } from 'pixi.js'

// Share each recolored frame between both renderers and the cached cabin.
// A luminance ramp keeps faces readable even on red and blue characters.
const cache = new WeakMap<Texture, Texture>()
export function matrixTexture(source: Texture) {
  const cached = cache.get(source)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(
    source.source.resource,
    source.frame.x,
    source.frame.y,
    source.width,
    source.height,
    0,
    0,
    source.width,
    source.height,
  )
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const rgba = pixels.data
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue
    const light = rgba[i] * 0.3 + rgba[i + 1] * 0.55 + rgba[i + 2] * 0.15
    rgba[i] = Math.max(0, light - 178) * 1.85
    rgba[i + 1] = light * 1.19
    rgba[i + 2] = light * 0.48 + Math.max(0, light - 180)
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = Texture.from(canvas)
  cache.set(source, texture)
  return texture
}
