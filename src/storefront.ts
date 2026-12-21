import type { Skin } from './mods/sdk'
import { streetHex } from './streetPaint.mjs'
import { hoverColor } from './highlights.mjs'
import { outline } from './outlines'
import { painter } from './arcadeArt'
import { Texture } from 'pixi.js'
import { identity } from './crowd.mjs'
import type { Theme } from './boulevardArt'

export type Shop = {
  id: string
  name: string
  color: number
  icon: string
  logo?: string
  address?: string
  nft?: boolean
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

const fronts: Record<string, number> = {
  usdc: 0,
  tether: 2,
  uniswap: 1,
  weth: 4,
  taproot: 2,
  inscription: 3,
  'op-return': 5,
  'litecoin-space': 1,
}
const front = (id: string) => fronts[id] ?? (identity(id) >>> 5) % 6
const wallScale = 0.79
export const frontY = (y: number) => 90 - (90 - y) * wallScale
export const signOffset = (id: string) => [2, 1, 4, 0, 1, 4][front(id)]

// Reflect the lettering around the center of the sign (x=2..101).
// The DOM logo uses the same offset relative to the door.
const signSpan = 2 + 101
const markX = 16
export const logoOffset = (mirrored: boolean) => (mirrored ? 56 - (signSpan - markX) : markX - 56)

// Shop fronts share a 112 × 100 footprint. Keep the entrance at (56,90),
// the sign mark centered at x=16 and the count directly above the door.
function paint(shop: Shop, theme: Theme, mirrored: boolean, shift: number, skin?: Skin) {
  const c = document.createElement('canvas')
  c.width = 336
  c.height = 300
  const g = c.getContext('2d')!
  g.scale(3, 3)
  const seed = identity(shop.id),
    winter = theme === 'Holiday',
    matrix = theme === 'Matrix'
  const brands: Record<string, string> = {
    usdc: '#1356cc',
    tether: '#008263',
    uniswap: '#e61e79',
    weth: '#7140b9',
    taproot: '#078570',
    inscription: '#d44726',
    'op-return': '#186cc2',
    'litecoin-space': '#256ac4',
  }
  const brand = streetHex(
    matrix ? '#086839' : (brands[shop.id] ?? '#' + shop.color.toString(16).padStart(6, '0')),
  )
  const { rect: box, oval, poly, leaves } = painter(g, seed, matrix)
  const kind = front(shop.id)
  const ink = matrix ? '#021b10' : '#2a3036'
  const frame = streetHex(
    matrix ? '#113e2a' : ['#394451', '#51333a', '#264c44', '#443837', '#393449', '#374443'][kind],
  )
  const wall = streetHex(
    matrix ? '#196842' : ['#ffd596', '#ff9874', '#84d59b', '#fa8050', '#c19cea', '#f6ce6e'][kind],
  )
  const side = streetHex(
    matrix ? '#0c472e' : ['#c28b50', '#c25a39', '#419767', '#b73d2d', '#825ba3', '#c09138'][kind],
  )
  const roof = streetHex(
    matrix ? '#0b462b' : ['#3677af', '#e51d72', '#198958', '#ad472c', '#68469e', '#247f95'][kind],
  )
  const pane = streetHex(matrix ? '#179560' : winter ? '#f8dc91' : seed & 1 ? '#49d6cd' : '#63c9ed')
  const paper = streetHex(matrix ? '#b1ffd3' : '#f7e9c9')
  const gold = streetHex(matrix ? '#61ef95' : '#fed378')
  const wood = streetHex(matrix ? '#2e9056' : '#935a3f')
  const sign = signOffset(shop.id)
  const stall = kind === 1 || kind === 3
  // The wall runs just under the next sign to avoid subpixel seams.
  const left = 2,
    edge = 102
  const y = frontY(16 + sign)
  const depth = kind === 4 ? 23 : kind === 5 ? 19 : kind === 2 ? 21 : 22
  const rear = y - depth
  const roofLeft = 1 + shift
  const roofRight = 101 + shift
  const rearEdge = edge + shift
  const shade = '#24192a30'
  // One contact shadow per footprint. The darker wall itself gives the
  // side its depth without stacking translucent layers on the pavement.
  poly(
    shade,
    left,
    88,
    edge,
    88,
    rearEdge,
    88 - depth,
    rearEdge + 3,
    92 - depth,
    103,
    94,
    left + 4,
    94,
  )
  poly(side, edge, y, rearEdge, rear, rearEdge, 89 - depth, edge, 89)
  box(left, y, edge - left, 89 - y, wall)
  box(left, 84, edge - left, 5, side)
  if (stall) {
    const peak = kind === 1 ? 8 : 17
    const ridge = rear - 2
    poly(
      frame,
      101,
      y,
      101,
      y + 4,
      roofRight,
      rear + 6,
      roofRight,
      rear + 1,
      roofRight - peak,
      ridge,
    )
    const stripe = 99 / 5
    const crest = (99 - 2 * peak) / 5
    for (let j = 0; j < 5; j++) {
      const x = 2 + j * stripe,
        top = 2 + shift + peak + j * crest
      const color = j % 2 && kind === 1 ? paper : j % 2 ? wall : brand
      poly(color, top, ridge, top + crest + 0.3, ridge, x + stripe + 0.3, y, x, y)
    }
    poly('#ffffff25', 2 + shift + peak, ridge, 101 + shift - peak, ridge, 101, y, 2, y)
    box(2 + shift + peak, ridge - 1, 99 - 2 * peak, 2, frame)
  } else if (kind === 2) {
    // A standing seam gable with a raised ridge.
    const ridge = y - 13
    poly(wall, 1, y, 52, ridge, 101, y)
    poly(roof, 1, y, roofLeft, rear, 52 + shift, ridge - depth, 52, ridge)
    poly(roof, 52, ridge, 52 + shift, ridge - depth, roofRight, rear, 101, y)
    poly('#ffffff2b', 1, y, roofLeft, rear, 52 + shift, ridge - depth, 52, ridge)
    poly(frame, 0, y, 52, ridge, 102, y, 102, y + 3, 52, ridge + 3, 0, y + 3)
    poly(frame, 52, ridge, 52 + shift, ridge - depth, 54 + shift, ridge - depth, 54, ridge + 1)
  } else {
    const up = kind === 4 ? 5 : 0
    poly(roof, 1, y, roofLeft, rear, roofRight, rear - up, 101, y - up)
    poly(frame, 101, y - up, roofRight, rear - up, roofRight, rear + 2, 101, y + 2)
    poly(wall, 2, y, 101, y - up, 101, y)
    poly(frame, 1, y - 2, 101, y - up - 2, 101, y - up + 1, 1, y + 1)
    if (kind === 4) {
      const glassShift = shift * (5 / 6)
      for (let j = 0; j < 2; j++) {
        const x = 10 + 44 * j,
          b = y - 4 - (x / 100) * up
        poly(
          pane,
          x,
          b,
          x + glassShift,
          b - depth + 5,
          x + 38 + glassShift,
          b - depth + 3,
          x + 38,
          b - 2,
        )
      }
    } else {
      box(roofLeft, rear, 100, 2, frame)
    }
  }
  // Map all front details onto a foreshortened wall. The door threshold
  // sits at the same world position as before.
  g.translate(0, frontY(0))
  g.scale(1, wallScale)
  function plant(x: number, y: number) {
    poly(wood, x - 6, y - 10, x + 6, y - 10, x + 4, y, x - 4, y)
    box(x - 7, y - 10, 14, 2, frame)
    leaves(x, y - 14, 7)
  }
  function windowPane(x: number, w: number) {
    box(x, 47, w, 32, frame)
    box(x + 2, 49, w - 4, 27, pane)
    if (shop.nft && x < 40) {
      box(x + 5, 58, w - 11, 18, paper)
      poly(brand, x + 6, 73, x + w * 0.46, 63, x + w - 7, 73)
      oval(x + w * 0.68, 62, 2.3, 2.3, gold)
    }
  }
  if (!stall) {
    windowPane(8, 30)
    windowPane(73, 24)
    box(40, 49, 31, 40, frame)
    box(44, 57, 23, 32, side)
    box(46, 59, 19, 30, ink)
    box(38, 89, 35, 3, wall)
  } else {
    box(10, 39, 86, 50, frame)
    poly(side, 96, 39, 96 + shift, 20, 96 + shift, 69, 96, 89)
    box(14, 46, 77, 38, side)
    box(39, 49, 33, 40, ink)
    for (const x of [2, 96]) box(x, 38, 6, 51, wood)
    const counterShift = shift / 2
    for (const x of [6, 72]) {
      const y = x === 6 ? 77 : 73
      poly(
        frame,
        x + 31,
        y,
        x + 31 + counterShift,
        y - 7,
        x + 31 + counterShift,
        y + 6,
        x + 31,
        y + 12,
      )
      box(x, y, 33, 12, wood)
      poly(
        wall,
        x - 1,
        y - 2,
        x - 1 + counterShift,
        y - 8,
        x + 32 + counterShift,
        y - 8,
        x + 32,
        y - 2,
      )
      box(x - 2, y - 2, 37, 3, paper)
      if (x === 6) continue
      if (!shop.nft && (seed >>> 16) % 3 === 0) {
        plant(x + 16, y - 3)
      } else if (kind === 1 || shop.nft) {
        box(x + 7, y - 19, 19, 17, paper)
        poly(brand, x + 9, y - 5, x + 16, y - 16, x + 24, y - 5)
      } else {
        for (let j = 0; j < 3; j++)
          oval(x + 7 + j * 9, y - 6, 3.2, 3.2, j % 2 ? gold : matrix ? pane : '#a4bd4f')
      }
    }
  }
  // The activity panes are drawn separately so the facade stays cached.
  g.translate(0, sign)
  poly(shade, 5, 38, 101, 38, 101, 42, 8, 42)
  const signShift = shift / 3
  poly(frame, 101, 16, 101 + signShift, 10, 101 + signShift, 33, 101, 39)
  poly(brand, 2, 16, 2 + signShift, 10, 101 + signShift, 10, 101, 16)
  poly('#ffffff30', 2, 16, 2 + signShift, 10, 101 + signShift, 10, 101, 16)
  box(2, 16, 99, 22, brand)
  box(2, 37, 99, 2, frame)
  if (winter) {
    box(2, 12, 101, 4, '#f4f9ff', 2)
    for (let i = 0; i < 12; i++)
      oval(6 + 9 * i, 15 + (i % 3), 1.5, 1.5, [gold, '#fc4549', '#65ebcd'][i % 3])
    box(4, 86 - sign, 27, 4, '#f4f9ff', 2)
    box(80, 86 - sign, 26, 4, '#f4f9ff', 2)
  }
  if (skin?.shop) {
    g.save()
    g.setTransform(3, 0, 0, 3, 0, 0)
    skin.shop(g, shop, seed, sign)
    g.restore()
  }
  // The scene mirrors the entire street. Only counter-flip the sign contents.
  if (mirrored) {
    g.translate(signSpan, 0)
    g.scale(-1, 1)
  }
  g.fillStyle = 'white'
  g.textAlign = 'center'
  g.font = 'bold 15px system-ui'
  if (shop.name.startsWith('0x') && !shop.nft) {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        if (((seed >>> (i * 3 + j)) & 1) === 0) continue
        for (const s of [-1, 1]) box(14 + s * 3.6 * j, 19 + i * 3.2, 3.6, 3.2, paper)
      }
  } else g.fillText(shop.icon || shop.name[0], markX, 32, 18)
  g.font = shop.name.startsWith('0x') ? 'bold 12px monospace' : '700 15px system-ui'
  g.fillText(
    shop.name.startsWith('0x')
      ? shop.name.slice(2)
      : shop.name.length > 12
        ? shop.name.slice(0, 11) + '…'
        : shop.name,
    64,
    32.5,
    71,
  )
  // The interactive panes occupy the existing glazing. On stalls the
  // openings are shorter so the merchandise remains in the foreground.
  const windows = stall
    ? [
        [14, 46, 25, 16],
        [72, 46, 19, 14],
      ]
    : [
        [10, 49, 26, 27],
        [75, 49, 20, 27],
      ]

  return {
    windows,
    trim: parseInt(frame.slice(1), 16),
    texture: Texture.from(c),
    glass: parseInt(pane.slice(1), 16),
    ...lazySilhouette(c),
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
