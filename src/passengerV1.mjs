// Portable Boulevard passenger v1. No DOM, randomness, fonts or network.
// Identical input yields the same source pixels before renderer scaling.
export const version = 1
const outfits = [
  ['#352439', '#633940', '#fac493', '#eb514c', '#90334a'],
  ['#b15c24', '#ffb935', '#ffe4bb', '#5589fa', '#273d91'],
  ['#1c1828', '#3e3945', '#b97554', '#ffb321', '#bc431b'],
  ['#222538', '#3a3f66', '#fdb689', '#56bb97', '#16726e'],
  ['#a61f66', '#fc5aa8', '#f8c6a4', '#fff8f5', '#927ca2'],
  ['#343764', '#615ec9', '#f3b187', '#903cef', '#46258f'],
  ['#22202c', '#473742', '#d18b65', '#fafafa', '#7893ba'],
  ['#9e3d24', '#ef6336', '#ffdab0', '#68cd63', '#25895b'],
  ['#523223', '#844634', '#ffd19f', '#f3bb26', '#c3581e'],
  ['#19233b', '#374262', '#af6a46', '#4cb6de', '#1c5998'],
  ['#3c2045', '#834d99', '#fee0b4', '#ec5898', '#ae326a'],
  ['#0e796e', '#30d1a3', '#ffc9a6', '#fffbcc', '#a8724d'],
  ['#e4f5fa', '#fdfdff', '#20273f', '#5a60a9', '#2c2e71'],
  ['#442237', '#63394b', '#e3a075', '#832f48', '#4a203c'],
  ['#71391a', '#bb6b3e', '#f3b987', '#34768c', '#1c445e'],
  ['#5b3165', '#8f628a', '#fed6b9', '#fa7146', '#ae2f39'],
  ['#212331', '#40344c', '#a96845', '#ffdf43', '#bb7919'],
]
export function canonicalID(id) {
  const hex = id.toLowerCase().replace(/^0x/, '')
  return /^[0-9a-f]{64}$/.test(hex) ? hex : null
}
export function signature(id) {
  const hex = canonicalID(id)
  return hex ? Array.from(hex, (c) => parseInt(c, 16).toString(2).padStart(4, '0')).join('') : null
}
export function traits(id) {
  const hex = canonicalID(id)
  const parts = new Uint8Array(8)
  // Local, count-only crowd slots have no transaction signature.
  for (let i = 0; i < (hex ? 32 : id.length); i++) {
    const value = hex ? parseInt(hex.slice(i * 2, i * 2 + 2), 16) : id.charCodeAt(i)
    const n = i % 8
    parts[n] = (parts[n] * 37 + value) & 255
  }
  // Distribute differences in the suffix over multiple visible features.
  for (let i = 0; i < 8; i++) parts[i] = (parts[i] + parts[(i + 7) % 8] * 29 + i * 11) & 255
  return {
    shape: parts[0] % 17,
    hair: parts[1] % 17,
    skin: parts[2] % 17,
    shirt: parts[3] % 17,
    pants: parts[4] % 17,
    trim: parts[5] % 17,
    shoes: parts[6] % 17,
    detail: parts[7] % 4,
  }
}
const shapes = []
function template(i, f) {
  const k = i * 9 + f
  if (shapes[k]) return shapes[k]
  const grid = new Uint8Array(1024)
  const ink = 1,
    root = 2,
    hair = 3,
    skin = 4,
    shirt = 5,
    shade = 6,
    shoe = 7,
    pants = 8,
    white = 9
  const side = f >= 6,
    back = f >= 3 && !side,
    step = f % 3,
    forward = step === 1
  const cap = [3, 8, 9, 15].includes(i),
    robot = i === 12,
    long = [1, 4, 7, 10, 15].includes(i)
  const b = (x, y, w, h, c) => {
    for (let row = y; row < y + h; row++) grid.fill(c, 32 * row + 16 + x, 32 * row + 16 + x + w)
  }
  const box = (x, y, w, h, c) => {
    b(x + 1, y, w - 2, h, ink)
    b(x, y + 1, w, h - 2, ink)
    b(x + 1, y + 1, w - 2, h - 2, c)
  }
  // Striding legs and the trailing sole.
  for (const sign of [-1, 1]) {
    const lifted = step > 0 && (sign === 1) === forward
    const leg = side ? (step ? sign * (forward ? 4 : -4) : sign * 2) : sign * 3
    const y = lifted ? 23 : 25
    box(leg - 2, 21, 5, y - 17, pants)
    b(leg - 1, 22, 2, 2, 10)
    box(leg - (side ? 4 : 3), y, 6, 4, shoe)
    b(leg - (side ? 3 : 2), y + 1, 3, 1, white)
  }
  box(-5, 14, 11, 10, shade)
  b(-4, 16, 8, 5, shirt)
  b(-3, 17, 2, 3, white)
  b(-3, 21, 6, 1, shirt)
  if (!back && !side) {
    b(0, 17, 1, 6, shade)
    b(1, 18, 2, 1, white)
  }
  for (const sign of [-1, 1]) {
    const x = side ? (step === 1 ? -2 : step === 2 ? 2 : 0) : sign * 6
    if (side && sign === -1) continue
    const y = 16 + (step ? sign * (forward ? 1 : -1) : 0)
    box(x - 2, y, 5, 7, shade)
    b(x - 1, y + 1, 3, 2, shirt)
    b(x - 1, y + 4, 3, 2, skin)
  }
  if (side || back) {
    const x = side ? 4 : -4
    box(x, 15, side ? 5 : 9, 8, shade)
    b(x + 1, 16, side ? 3 : 7, 3, shirt)
    b(x + 2, 17, 2, 1, white)
  }
  if (long) box(side ? 3 : -7, 9, side ? 6 : 15, 10, root)
  // Hair silhouettes, ears and the face plane.
  box(-7, 5, 15, 11, root)
  box(-6, 3, 13, 12, root)
  b(-4, 4, 9, 3, hair)
  b(-5, 6, 3, 2, hair)
  b(0, 4, 3, 1, 11)
  if (!back) {
    const l = side ? -7 : -5
    box(l, 8, side ? 11 : 12, 9, skin)
    b(l + 2, 15, 6, 1, 12)
    b(l + 1, 9, side ? 8 : 10, 1, 13)
    if (!robot) {
      b(l + 1, 7, 3, 3, root)
      b(l + 4, 7, 2, 2, root)
      if (!side) b(3, 7, 2, 4, root)
      for (const x of side ? [-5] : [-3, 3]) {
        b(x, 11, 2, 3, ink)
        b(x, 11, 1, 1, white)
      }
      b(side ? -6 : 0, 14, 2, 1, 14)
      if (i === 2 || i === 14) {
        box(side ? -7 : -5, 10, 6, 5, 15)
        b(side ? -5 : -3, 11, 2, 1, 16)
        if (!side) {
          box(1, 10, 6, 5, 15)
          b(3, 11, 2, 1, 16)
        }
      }
      if (side) {
        b(2, 8, 4, 5, root)
        b(2, 12, 2, 2, skin)
      }
    } else {
      b(l + 1, 9, side ? 8 : 10, 6, 17)
      for (const x of side ? [-5, -2] : [-3, 3]) b(x, 11, 2, 2, 18)
    }
  } else {
    b(-5, 8, 11, 5, hair)
    b(-4, 12, 9, 2, root)
    if (long) {
      b(-5, 11, 11, 6, root)
      b(-4, 10, 5, 5, hair)
    }
  }
  if (cap) {
    box(-7, 3, 15, 6, shade)
    b(-5, 4, 9, 3, shirt)
    box(side ? -10 : -7, 7, side ? 14 : 16, 3, shirt)
    b(side ? -5 : 0, 5, 2, 1, white)
  } else if (i === 7 || i === 13) {
    for (const x of [-6, 3]) {
      box(x, 1, 5, 6, root)
      b(x + 1, 2, 2, 2, hair)
    }
  } else if (i === 4 || i === 10) {
    box(side ? 4 : -9, 5, 6, 7, hair)
    b(side ? 6 : -8, 6, 3, 1, white)
  } else if (robot) {
    b(0, 1, 1, 3, ink)
    b(-1, 1, 3, 2, 19)
  } else if (i === 16 || i === 5) {
    box(-4, 1, 8, 5, shade)
    b(-3, 2, 5, 2, shirt)
  }
  // Each hex digit has one square on the back panel. All 64 are present.
  if (back) for (let j = 0; j < 64; j++) grid[(16 + (j >> 3)) * 32 + 12 + (j % 8)] = 32 + j
  else if (!side) for (let j = 0; j < 4; j++) grid[(17 + j) * 32 + 13] = 20 + j
  shapes[k] = grid
  return grid
}
const paint = [
  '#241d32',
  '#51485d',
  '#796986',
  '#ae91a2',
  '#ffe4cd',
  '#ff9d78',
  '#eb554b',
  '#ab3157',
  '#772e8f',
  '#8c71ec',
  '#5364be',
  '#359bd2',
  '#1a687d',
  '#199980',
  '#62dcbe',
  '#ffd548',
]
function rgb(hex) {
  return Number.parseInt(hex.slice(1), 16)
}
const palettes = outfits.map((v) => v.map(rgb))
const fixed = [
  '#6476a3',
  '#dbcada',
  '#d58365',
  '#b37159',
  '#833739',
  '#21314a',
  '#8ce4ea',
  '#142943',
  '#5afffc',
  '#2cecd4',
].map(rgb)
const thread = paint.map(rgb)
function tint(color, matrix) {
  if (!matrix) return color
  const l = (color >>> 16) * 0.3 + ((color >> 8) & 255) * 0.55 + (color & 255) * 0.15
  return (
    (Math.round(Math.max(0, l - 178) * 1.85) << 16) |
    (Math.min(255, Math.round(l * 1.19)) << 8) |
    Math.round(l * 0.48 + Math.max(0, l - 180))
  )
}
// Draw into an RGBA array. The caller can use a single buffer for an entire
// cabin. Each target rectangle must fit within its buffer.
export function drawPassenger(
  buffer,
  id,
  frame = 0,
  matrix = false,
  stride = 32,
  left = 0,
  top = 0,
  d = 32,
) {
  const t = traits(id),
    hex = canonicalID(id)
  const grid = template(t.shape, frame)
  const [root, hair] = palettes[t.hair],
    skin = palettes[t.skin][2],
    [, , , shirt, shade] = palettes[t.shirt]
  const colors = [
    0,
    0x241d32,
    root,
    hair,
    skin,
    shirt,
    shade,
    palettes[t.shoes][0],
    palettes[t.pants][4],
    0xfff9e2,
    ...fixed,
  ]
  for (let j = 0; j < 4; j++) colors.push((j + t.detail) % 3 ? shirt : palettes[t.trim][3])
  if (matrix) for (let j = 1; j < colors.length; j++) colors[j] = tint(colors[j], true)
  const back = frame >= 3 && frame <= 5
  if (back)
    for (let j = 0; j < 64; j++)
      colors[32 + j] = tint(thread[hex ? parseInt(hex[j], 16) : t.trim % 16], matrix)
  for (let y = 0; y < d; y++) {
    const row = Math.floor(((y + 0.5) * 32) / d) * 32
    for (let x = 0; x < d; x++) {
      const token = grid[row + Math.floor(((x + 0.5) * 32) / d)]
      if (!token) continue
      const c = colors[token],
        offset = ((top + y) * stride + left + x) * 4
      buffer[offset] = c >>> 16
      buffer[offset + 1] = (c >>> 8) & 255
      buffer[offset + 2] = c & 255
      buffer[offset + 3] = 255
    }
  }
}
export function passengerPixel(id, frame, x, y) {
  if (x < 0 || y < 0 || x >= 32 || y >= 32) return false
  return !!template(traits(id).shape, frame)[Math.floor(y) * 32 + Math.floor(x)]
}
