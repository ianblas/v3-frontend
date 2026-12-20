import type { Skin } from './mods/sdk'
import { pavement } from './streetPaint.mjs'
import { curbX, laneEdge, busCenter } from './streetLayout.mjs'
import { painter } from './arcadeArt'
import { Texture } from 'pixi.js'
export type Theme = 'Default' | 'Holiday' | 'Matrix'

// Paint in world coordinates once per theme. Every repeated street segment
// lines up with the two ends of its neighbors, even in a mirrored pane.
// Cover the full three-column market with the same joints as the sidewalk.
const slabWidth = 58
const columns = 11
export const tileLeft = curbX - columns * slabWidth
export const tileWidth = laneEdge - tileLeft
const tiles = new Map<string, Texture>()
export function streetTile(theme: Theme, skin?: Skin) {
  const key = skin?.id ?? theme
  const prev = tiles.get(key)
  if (prev) return prev
  const winter = theme === 'Holiday',
    matrix = theme === 'Matrix'
  const tile = document.createElement('canvas')
  tile.width = tileWidth * 2
  tile.height = 420 * 2
  const g = tile.getContext('2d')!
  g.scale(2, 2)
  g.translate(-tileLeft, 0)
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  if (!matrix) {
    // Low-contrast concrete and slate asphalt keep the strongest contrast on traffic.
    // Use larger slabs with shallow joints across both the market and queue.
    rect(tileLeft, 0, tileWidth, 420, pavement.joint)
    for (let col = 0; col < Math.ceil(columns / 2); col++)
      for (let row = 0; row < 4; row++)
        rect(
          curbX - (col + 1) * slabWidth * 2 + 1,
          row * 105,
          slabWidth * 2 - 1,
          104,
          (col + row) % 2 ? pavement.slab : pavement.concrete,
        )
    rect(curbX, 0, laneEdge - curbX, 420, pavement.asphalt)
    rect(curbX, 0, 10, 420, pavement.gutter)
    rect(curbX, 0, 8, 420, pavement.edge)
    for (let y = 0; y < 420; y += 84) rect(curbX, y, 6, 83, pavement.curb)
    for (const x of [curbX + 16, laneEdge - 10]) rect(x, 0, 4, 420, pavement.lane)
    if (winter) {
      // Irregular banks on the two shoulders, baked into the repeating tile.
      // Keep the middle of the queue and both wheel tracks bare.
      function drift(x: number, y: number, width: number, length: number) {
        for (const offset of [2, 0]) {
          g.fillStyle = offset ? '#b5c9d9' : '#edf6fb'
          g.beginPath()
          for (const [dx, dy, rx, ry] of [
            [0, 0, 0.8, 0.76],
            [-0.38, 0.44, 0.68, 0.45],
            [0.26, -0.64, 0.47, 0.36],
            [-0.81, -0.25, 0.56, 0.31],
            [-1.64, 0.15, 0.23, 0.1],
            [-0.22, 1.07, 0.32, 0.07],
          ]) {
            const cx = x + dx * width,
              cy = y + dy * length + offset
            g.moveTo(cx + rx * width, cy)
            g.ellipse(cx, cy, rx * width, ry * length, 0, 0, Math.PI * 2)
          }
          g.fill()
        }
      }
      drift(curbX + 1, 78, 12, 47)
      drift(curbX + 2, 152, 6, 12)
      drift(curbX, 305, 9, 30)
      drift(laneEdge - 3, 211, 6, 36)
      drift(laneEdge - 2, 372, 4, 16)
      drift(124, 112, 18, 25)
      drift(132, 354, 12, 17)
      drift(-119, 245, 18, 33)
      drift(-214, 88, 22, 20)
    }
  } else {
    const road = '#03140c'
    const joint = '#154430'
    const pavers = ['#08251b', '#09291d']
    const { poly, oval } = painter(g, 0, matrix)
    const stone = ['#338959', '#2e714e']
    const face = '#165739'
    const paint = '#54dc90'
    const ink = '#0f4029'
    rect(tileLeft, 0, tileWidth, 420, joint)
    for (let k = 0; k < columns; k++)
      for (let j = 0; j < 7; j++)
        rect(
          curbX + 1 - (k + 1) * slabWidth,
          j * 60,
          slabWidth - 1,
          59,
          pavers[(k * 3 + j * 2) % 5 === 1 ? 1 : 0],
        )
    rect(curbX, 0, laneEdge - curbX, 420, road)
    // Shallow stone blocks. A warm top, a cut face and one strip of
    // shadow keep the entire gutter inside the existing boarding step.
    rect(curbX, 0, 15, 420, '#01130d')
    rect(curbX, 0, 13, 420, face)
    for (let i = 0; i < 10; i++) {
      const x = curbX
      const y = i * 42
      poly(stone[i % 3 === 1 ? 1 : 0], x, y, x + 10, y, x + 10, y + 39, x + 8, y + 41, x, y + 41)
      poly(ink, x + 10, y + 39, x + 13, y + 41, x + 13, y + 42, x + 8, y + 41)
      if (i % 2 === 0) rect(x + 5, y + 1, 5, 38, paint)
      else rect(busCenter - 3, y - 23, 6, 39, '#71e99c')
    }
    // A recessed grate replaces part of one stone. The service cover
    // sits in the asphalt on the far side of the lane.
    rect(curbX + 1, 134, 13, 26, ink)
    for (let j = 0; j < 5; j++) rect(curbX + 3, 137 + j * 4.5, 9, 2.5, '#03140c')
    const cx = laneEdge - 18
    oval(cx, 98, 10, 10, ink)
    oval(cx, 98, 7, 7, road)
    for (const dy of [-3, 1]) rect(cx - 5, 98 + dy, 10, 2, ink)
  }
  skin?.tile?.(g, { left: tileLeft, curb: curbX, right: laneEdge, height: 420 })
  const texture = Texture.from(tile)
  tiles.set(key, texture)
  return texture
}

// A small planted square fills leftover market space. Kept separate from
// labeled, interactive shops so decoration never suggests a data source.
const parks = new Map<string, Texture>()
export function courtyard(theme: Theme, variant: number) {
  const key = theme + variant
  const cached = parks.get(key)
  if (cached) return cached
  const c = document.createElement('canvas')
  c.width = 224
  c.height = 200
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const night = theme === 'Matrix',
    snow = theme === 'Holiday'
  const dark = night ? '#072e1d' : '#33414a'
  const wood = night ? '#32a567' : '#ba7149'
  function box(x: number, y: number, w: number, h: number, col: string) {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  function circle(x: number, y: number, r: number, col: string) {
    g.fillStyle = col
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  const { leaves, oval, rect, poly, random } = painter(g, variant * 121, night)
  function tree(x: number, y: number, r: number) {
    oval(x + 9, y + 12, r * 0.86, r * 0.74, '#40271634')
    rect(x - 2, y, 5, r * 0.95, wood)
    leaves(x, y, r)

    if (snow) oval(x - 4, y - 6, r * 0.63, r * 0.37, '#f7fcffff')
    if (snow)
      for (let j = 0; j < 6; j++)
        circle(
          x + Math.cos(j * 1.04) * r * 0.75,
          y + Math.sin(j * 1.04) * r * 0.75,
          1.8,
          j % 2 ? '#ffd975' : '#dc434a',
        )
  }
  if (variant % 2) {
    g.translate(112, 0)
    g.scale(-1, 1)
  }

  // Keep these silhouettes smaller than a shop and leave open paving between lots.
  g.translate(56, 50)
  g.scale(0.86, 0.86)
  g.translate(-56, -50)
  function fir(x: number, y: number, r: number) {
    oval(x + 4, y + 3, r, r * 0.45, '#56779240')
    rect(x - 2, y - 10, 4, 10, '#86614b')
    for (let j = 0; j < 3; j++) {
      const w = r * (1 - j * 0.19),
        b = y - 6 - j * r * 0.65
      poly(['#295951', '#387568', '#559683'][j], x - w, b, x, b - w * 1.55, x + w, b)
      poly(
        '#fafefe',
        x - w * 0.72,
        b - w * 0.45,
        x,
        b - w * 1.55,
        x + w * 0.72,
        b - w * 0.45,
        x + w * 0.2,
        b - w * 0.61,
        x - w * 0.2,
        b - w * 0.3,
      )
    }
  }
  if (night) {
    // Circuit gardens, relay towers, and wireframe nodes.
    const mint = '#59e99b',
      ink = '#145d40'
    g.lineWidth = 1.5
    g.strokeStyle = '#38ae74'
    for (let j = 0; j < 5; j++) {
      const x = 14 + j * 20,
        y = 20 + Math.floor(random() * 58)
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x, 50)
      g.lineTo(56, 50)
      g.stroke()
      rect(x - 3, y - 3, 6, 6, ink)
      rect(x - 1, y - 1, 2, 2, mint)
    }
    switch (variant % 4) {
      case 0:
        for (let j = 0; j < 3; j++) {
          const x = 30 + j * 18,
            h = 18 + random() * 30
          rect(x, 66 - h, 14, h, ink, 2)
          for (let k = 0; k < h - 6; k += 6)
            rect(x + 3, 62 - k, 8, 2, random() > 0.5 ? mint : '#082f24')
        }
        break
      case 1:
        for (const r of [24, 17, 10]) {
          g.beginPath()
          g.arc(56, 50, r, variant, variant + 5.5)
          g.stroke()
        }
        circle(56, 50, 4, mint)
        break
      case 2:
        for (let j = 0; j < 7; j++)
          for (let k = 0; k < 7; k++)
            if (random() > 0.42) rect(30 + 8 * j, 24 + 8 * k, 5, 5, random() > 0.75 ? mint : ink)
        break
      case 3:
        poly('#299967', 32, 37, 56, 24, 80, 37, 56, 50)
        poly('#166a48', 32, 37, 56, 50, 56, 77, 32, 64)
        poly('#0e412f', 56, 50, 80, 37, 80, 64, 56, 77)
        for (let k = 0; k < 3; k++) rect(39, 50 + k * 4, 3, 2, mint)
    }
  } else if (snow && (variant === 2 || variant === 5 || variant === 11)) {
    fir(38, 77, 22)
    fir(72, 58, 15)
    for (let i = 0; i < 3; i++) {
      const x = 57 + i * 13,
        y = 72 + (i % 2) * 7
      rect(x, y, 12, 11, i === 1 ? '#497e6e' : '#bc5151', 1)
      rect(x + 5, y, 2, 11, '#ffdb8b')
      rect(x, y + 3, 12, 2, '#ffdb8b')
    }
  } else if (snow && (variant === 1 || variant === 7 || variant === 10)) {
    fir(30, 61, 16)
    oval(70, 73, 22, 7, '#769bb945')
    circle(66, 63, 16, '#fff')
    circle(66, 42, 12, '#fff')
    rect(54, 50, 24, 5, '#ce5252', 2)
    rect(73, 54, 4, 11, '#ce5252')
    for (const x of [62, 70]) circle(x, 39, 1.5, dark)
    poly('#ea9240', 66, 42, 77, 46, 66, 46)
    rect(53, 30, 26, 4, dark)
    rect(57, 19, 18, 12, dark, 2)
  } else if (variant === 1 || variant === 8) {
    // Staggered flower boxes.
    for (let i = 0; i < 3; i++) {
      const x = 14 + i * 27,
        y = 22 + Math.sin(i + variant) * 9
      rect(x + 3, y + 4, 22, 56, '#603d272e', 4)
      rect(x, y, 22, 56, '#ae7658', 4)
      for (let j = 0; j < 3; j++) {
        leaves(x + 11, y + 10 + j * 17, 10)
        for (let k = 0; k < 4; k++)
          circle(
            x + 6 + random() * 11,
            y + 6 + j * 17 + random() * 10,
            2,
            ['#f3bf57', '#fff1db', '#dc7866'][i],
          )
      }
    }
  } else if (variant === 7 || variant === 9) {
    oval(54, 51, 42, 26, snow ? '#93bbcd' : '#adb497', -0.36)
    oval(54, 48, 39, 24, snow ? '#c2e3f8' : '#659fa2', -0.36)
    for (let j = 0; j < 4; j++) rect(33 + random() * 28, 37 + random() * 18, 12, 1, '#ffffff99')
    if (snow) fir(23, 53, 15)
    else
      for (const [x, y] of [
        [34, 56],
        [46, 62],
        [72, 33],
      ]) {
        circle(x, y, 6, '#628447')
        circle(x + 2, y - 1, 2, '#ffe8ed')
      }
    leaves(85, 64, 12)
  } else if (variant === 10 || variant === 11) {
    tree(27, 27, 17)
    for (const y of [28, 67]) for (let i = 0; i < 3; i++) rect(46, y + i * 4, 44, 3, wood)
    rect(39, 41, 58, 24, '#94583941', 4)
    for (let j = 0; j < 6; j++) rect(36 + j * 10, 39, 9, 23, '#bf895d', 1)
    circle(65, 50, 6, '#e8dec2')
    leaves(65, 49, 5)
  } else if (variant === 4) {
    oval(62, 56, 41, 41, '#1a12152a')
    // Stepped circular fountain.
    const blue = night ? '#0dab66' : snow ? '#d5eafa' : '#58aaba'
    circle(56, 50, 42, night ? '#135332' : '#aaa6a0')
    circle(56, 50, 38, night ? '#629e7e' : '#f0e8d5')
    oval(56, 50, 34, 34, blue)
    circle(56, 50, 24, night ? '#046636' : '#a5d9d6')
    circle(56, 50, 21, blue)
    circle(56, 50, 13, night ? '#135332' : '#eee1c3')
    circle(56, 50, 9, night ? '#43966e' : '#9cadae')
    circle(56, 50, 5, blue)
    for (let j = 0; j < 6; j++)
      circle(56 + Math.cos(j * 1.047) * 29, 50 + Math.sin(j * 1.047) * 29, 1.8, '#e4f7fc')
  } else if (variant === 5) {
    // Umbrellas and stools.
    for (const [x, y] of [
      [31, 32],
      [82, 68],
    ]) {
      oval(x + 6, y + 9, 24, 24, '#321a1552')
      for (const d of [-1, 1]) box(x - 7, y + 24 * d - 4, 14, 8, wood)
      for (let i = 0; i < 10; i++) {
        g.beginPath()
        g.moveTo(x, y)
        g.arc(x, y, 23, i * 0.6284, (i + 1) * 0.6284)
        g.closePath()
        g.fillStyle = i % 2 ? '#f8ecdb' : night ? '#0b9652' : x === 31 ? '#d56849' : '#33899b'
        g.fill()
      }
      circle(x, y, 3, dark)
    }
    tree(86, 20, 16)
  } else if (variant === 6) {
    tree(24, 71, 20)
    tree(51, 52, 24)
    tree(78, 32, 29)
  } else {
    rect(11, 17, 98, 74, '#46273735', 6)
    rect(7, 11, 98, 73, night ? '#0e4b2c' : snow ? '#cee6ef' : '#b58a67', 5)
    rect(10, 14, 92, 67, night ? '#0e3626' : snow ? '#f3fbff' : '#698147', 4)
    tree(32, 44, 27)
    tree(67, 27, 22)
    if (variant < 2) {
      box(57, 63, 6, 24, dark)
      box(90, 63, 6, 24, dark)
      for (let i = 0; i < 4; i++) box(51, 64 + i * 6, 52, 4.7, snow && i === 0 ? '#fff' : wood)
    } else {
      tree(85, 58, 21)
      tree(54, 69, 14)
    }
  }
  const texture = Texture.from(c)
  parks.set(key, texture)
  return texture
}
