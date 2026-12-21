import type { Skin } from './mods/sdk'
import { hoverColor } from './highlights.mjs'
import { outline } from './outlines'
import { Texture } from 'pixi.js'
import type { Theme } from './boulevardArt'
import { paintShop, type Shop } from './shopArt'
export { frontY, signOffset, logoOffset, type Shop } from './shopArt'

function paint(...args: Parameters<typeof paintShop>) {
  const { canvas, ...details } = paintShop(...args)
  return { ...details, texture: Texture.from(canvas), ...lazySilhouette(canvas) }
}

// District refreshes should only paint the shops that changed. Both street
// renderers may share a texture. Never evict a facade while it is mounted.
type Facade = ReturnType<typeof paint> & { users: number; outline?: Texture }
const cache = new Map<string, Facade>()
export function facade(shop: Shop, theme: Theme, mirrored: boolean, shift: number, skin?: Skin) {
  const key = JSON.stringify([
    skin?.id ?? theme,
    mirrored,
    shift,
    shop.id,
    shop.name,
    shop.icon,
    shop.color,
    shop.nft,
  ])
  const item: Facade = cache.get(key) ?? { ...paint(shop, theme, mirrored, shift, skin), users: 0 }
  cache.delete(key)
  cache.set(key, item)
  item.users++
  return {
    texture: item.texture,
    contains: item.contains,
    glass: item.glass,
    trim: item.trim,
    windows: item.windows,
    outline: () => (item.outline ??= item.trace()),
    release() {
      item.users--
      if (cache.size > 40)
        for (const [k, v] of cache) {
          if (v.users) continue
          v.texture.destroy(true)
          v.outline?.destroy(true)
          cache.delete(k)
          if (cache.size <= 40) break
        }
    },
  }
}

// Sample once at two pixels per local unit. Discard the translucent pavement
// shadow and reuse the same coverage for picking and the lazy outline.
// A hit mask requires a synchronous canvas readback. Most storefronts
// never receive a pointer, so defer it until a hit or an outline is needed.
function lazySilhouette(canvas: HTMLCanvasElement) {
  let mask: ReturnType<typeof silhouette> | undefined
  const get = () => (mask ??= silhouette(canvas))
  return {
    contains: (x: number, y: number) =>
      x >= 0 && x < 112 && y >= 0 && y < 100 && get().contains(x, y),
    trace: () => get().trace(),
  }
}

function silhouette(canvas: HTMLCanvasElement) {
  const mask = document.createElement('canvas')
  mask.width = 224
  mask.height = 200
  const ctx = mask.getContext('2d')!
  ctx.drawImage(canvas, 0, 0, 224, 200)
  const pixels = ctx.getImageData(0, 0, 224, 200)
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] >= 128 ? 255 : 0
  function contains(x: number, y: number) {
    return (
      x >= 0 &&
      x < 112 &&
      y >= 0 &&
      y < 100 &&
      pixels.data[(Math.floor(y * 2) * 224 + Math.floor(x * 2)) * 4 + 3] !== 0
    )
  }
  function trace() {
    ctx.putImageData(pixels, 0, 0)
    return Texture.from(outline(mask, 9, hoverColor))
  }
  return { contains, trace }
}
