// Cutout sprites. A small set of indexed masks is shared by both streets,
// the inspector and all seats. Colors and accessories come from the full ID.
import { cuts, headwear as originalHeadwear, details } from './wardrobe.mjs'
import { drawGuest, guests } from './guestCast.mjs'
import { looks, style as originalStyle, dress } from './collection.mjs'
export { extras, outfits, finishes } from './wardrobe.mjs'
export function canonicalID(id) {
  const hex = id.toLowerCase().replace(/^0x/, '')
  return /^[0-9a-f]{64}$/.test(hex) ? hex : null
}
export const gaits = [
  [1, 1, 1],
  [0.78, 0.7, 0.8],
  [1.17, 1, 1.3],
  [1, 1.4, 1],
  [0.88, 1.21, 0.7],
  [1.1, 0.6, 0.85],
  [0.85, 0.88, 1.32],
  [1.15, 1.22, 0.72],
  [1.08, 0.72, 1.27],
  [0.8, 1.12, 1.08],
  [0.94, 0.64, 0.68],
  [1.12, 1.26, 1.12],
].map((row) => Object.freeze(row))
Object.freeze(gaits)

export const version = 1
export const haircuts = [
  'crop',
  'fringe',
  'waves',
  'sweep',
  'spikes',
  'part',
  'bob',
  'curls',
  'buns',
  'pony',
  'coils',
  'buzz',
  'quiff',
  'mohawk',
  'braids',
  'tuft',
  'flip',
  'locks',
  'cap',
  'snapback',
  'beanie',
  'pom',
  'band',
  'visor',
  'helmet',
  'hood',
  'headphones',
  'pilot',
  'beret',
  'pigtails',
  'flat top',
  'cowlick',
  'bat',
  'alien',
  'penguin',
  'unicorn',
  ...guests.map(([name]) => name),
]
export const styles = [...haircuts.slice(0, 32), ...cuts, ...looks]
export const species = haircuts.slice(32)
const hair = [
  0x161820, 0x221b1b, 0x593832, 0x84583c, 0x8f462b, 0xb55e36, 0xca8551, 0xf6b77b, 0xf9dfae,
  0xf6e8c9, 0xdec8af, 0x988375, 0x986444, 0xb23920, 0x512530, 0x593b46, 0x8b3458, 0xd75887,
  0xdcb4d1, 0x894bbb, 0x434180, 0x174761, 0x228185, 0x2e9c78, 0xa8b5b9, 0x656775, 0x363645,
  0xe6e3db, 0x281c24, 0x40262a, 0x774832, 0xa46237, 0xdd5326, 0xf69045, 0xf8c844, 0xffe65e,
  0x201f29, 0x412e31, 0x442634, 0x282335, 0x241d1e, 0x3152af, 0x783879, 0x753022, 0xe1d1a8,
  0x171a20, 0x572e21, 0x6b4631,
]
const skin = [
  0xffe0c9, 0xffcfb2, 0xf4bc92, 0xe9ad85, 0xdf9972, 0xc6845e, 0xb77453, 0xa86846, 0x965b40,
  0x824731, 0x734632, 0x673b2d, 0x58352a, 0x492d26, 0xffdfb2, 0xffcb9e, 0xffdfc0, 0xe4a273,
  0xba744f, 0x874d33, 0xffe1be, 0xf3b881, 0x713f2d, 0xffdca8, 0x9c583a, 0xd59569, 0xffd7b8,
  0xffceb0,
]
const fabric = [
  0x254859, 0x183649, 0x007482, 0x449c98, 0x6fbca0, 0x33533a, 0x67894e, 0x92a658, 0xa86339,
  0xc38b38, 0xe7a331, 0xe9774b, 0xbb402d, 0xcc4163, 0x9f3259, 0x501c35, 0x5a4884, 0x6566b5,
  0x9c75bf, 0xb583a1, 0xfab2a8, 0xf7daaf, 0xe9d8cc, 0xbacaba, 0x879cad, 0x5a7287, 0x434869,
  0x243354, 0x193f86, 0x3076ba, 0x508fcb, 0x7bcfdb, 0x696360, 0x4d443e, 0x241e28, 0x373844,
  0x394841, 0x694d5a, 0x8c4138, 0xfe6740, 0xffbd41, 0x207766, 0x8e64aa, 0x73769d, 0x2885ce,
  0xeeb11b, 0x2b9276, 0xeb5250, 0x985caa, 0x453a95, 0x21a7a6, 0xe6793f, 0xb12d5c, 0x317158,
  0x73b4d5, 0x7a93c2, 0xc75889, 0x394c7e, 0x323044, 0xa83928, 0xfb8557, 0xc1e04c, 0x147d94,
  0x304d64,
]
// Preserve the original swatches. Hair extensions include saturated dyes,
// cool darks and pastels instead of mixing all hues with a common tint.
hair.push(
  0x10294c,
  0x2e51bc,
  0x1d93ce,
  0x4ed4ef,
  0x9fe6ec,
  0x365c81,
  0x072f39,
  0x097173,
  0x14aba4,
  0x3fc99d,
  0x7ae4bc,
  0x376b55,
  0x391c60,
  0x5939b7,
  0x7553dd,
  0xa675ee,
  0xceb0ff,
  0x553373,
  0x561c46,
  0xa32467,
  0xe83f92,
  0xf482af,
  0xffbed5,
  0x8f4675,
  0x191b2d,
  0x303554,
  0x505981,
  0x7685a5,
  0xa1b7d3,
  0xebf4fa,
  0x1c151b,
  0x40232d,
  0x5e2f30,
  0x873b34,
  0xb75639,
  0xef8844,
  0x513126,
  0x854e24,
  0xb27b3d,
  0xe89c37,
  0xffd359,
  0xffe79d,
  0x381c2a,
  0x73212d,
  0xac2538,
  0xdc3547,
  0xfa5a4b,
  0xff9984,
  0x161726,
  0x282538,
  0x372948,
  0x583e61,
  0x826685,
  0xcba6cd,
  0x18171a,
  0x33292a,
  0x57403c,
  0x785a51,
  0x9c7363,
  0xce9b80,
  0x1a2026,
  0x28343e,
  0x454f5b,
  0x73838b,
  0xb5c8c8,
  0xf5f3e9,
  0x202433,
  0x2f3968,
  0x414ea2,
  0x6179ea,
  0x9aacfe,
  0xd4dcff,
  0x212729,
  0x1b4546,
  0x286365,
  0x34918c,
  0x63b9a8,
  0xacebdc,
  0x2a182d,
  0x4c2133,
  0x732347,
  0x933d59,
  0xbd527d,
  0xe57baa,
  0x281b19,
  0x4f302c,
  0x784129,
  0xad5428,
  0xd97a38,
  0xf8af55,
  0x2c211e,
  0x52362c,
  0x83644c,
  0xc59762,
  0xf6d48b,
  0xffedbf,
)
// Shift lightness and contrast about each fabric's own midpoint. This
// preserves the hue of each cap and jacket from the original palette.
function shades(list, variants) {
  const original = list.slice()
  for (const [offset, contrast] of variants)
    for (const base of original) {
      const r = base >> 16,
        g = (base >> 8) & 255,
        b = base & 255
      const mid = (Math.max(r, g, b) + Math.min(r, g, b)) / 2
      const tone = (n) =>
        Math.min(255, Math.max(0, Math.round(mid + offset + (n - mid) * contrast)))
      let color = (tone(r) << 16) | (tone(g) << 8) | tone(b)
      while (list.includes(color)) color++
      list.push(color)
    }
}
shades(skin, [
  [8, 1.03],
  [-9, 0.98],
])
shades(fabric, [
  [22, 1.1],
  [-14, 1.12],
  [5, 1.32],
])
export const palettes = Object.freeze({
  hair: Object.freeze(hair),
  skin: Object.freeze(skin),
  fabric: Object.freeze(fabric),
})
const threads = [
  0x382739, 0x564861, 0x6d7882, 0xaa9db8, 0xfde8c4, 0xff9d78, 0xeb554b, 0xab3157, 0x772e8f,
  0x8c71ec, 0x5364be, 0x359bd2, 0x1a687d, 0x199980, 0x62dcbe, 0xffd548,
]
// Cosmetic only. Expressions convey no claim about transaction status.
export const expressions = [
  'calm',
  'wary',
  'focused',
  'sleepy',
  'amused',
  'curious',
  'unimpressed',
  'startled',
  'cheerful',
  'skeptical',
  'nervous',
  'smug',
  'drowsy',
  'determined',
  'delighted',
  'surprised',
  'puzzled',
  'grumpy',
  'excited',
  'whistling',
  'annoyed',
  'shy',
  'laughing',
  'dreamy',
]
const moods = expressions.slice()
expressions.push(...moods.map((m) => 'side-eye ' + m), ...moods.map((m) => 'wide ' + m))
for (const list of [styles, species, haircuts, expressions]) Object.freeze(list)
// canonicalID has already validated and lowercased every digit. Decode
// without allocating 32 temporary strings for each new seat.
function nibble(code) {
  return code > 57 ? code - 87 : code - 48
}
export function traits(id) {
  const hex = canonicalID(id)
  const bytes = new Uint8Array(8)
  for (let j = 0; j < (hex ? 32 : id.length); j++) {
    const v = hex
      ? (nibble(hex.charCodeAt(2 * j)) << 4) | nibble(hex.charCodeAt(2 * j + 1))
      : id.charCodeAt(j)
    bytes[j % 8] = (bytes[j % 8] * 37 + v) & 255
  }
  // A bijection over the final two bytes for any fixed prefix. One slot
  // per species and motif. A separate byte selects the enamel finish.
  const ticket = ((bytes[6] << 8) | bytes[7]) ^ 0x6c31
  const enamel = bytes[4]
  for (let i = 0; i < 16; i++)
    bytes[i % 8] = (bytes[i % 8] * 17 + bytes[(i + 7) % 8] * 29 + i * 11) & 255
  const rare = ticket < 600
  const variant = rare ? Math.floor(ticket / 150) : 0
  const finish = !rare
    ? 0
    : enamel < 80
      ? 0
      : enamel < 128
        ? 1
        : enamel < 168
          ? 2
          : enamel < 200
            ? 3
            : enamel < 224
              ? 4
              : enamel < 240
                ? 5
                : enamel < 250
                  ? 6
                  : enamel < 255
                    ? 7
                    : 8
  const expressionIndex = (bytes[2] ^ bytes[7] ^ (bytes[5] >> 2)) % expressions.length
  const cut = rare ? 0 : Math.floor((((bytes[0] << 8) | bytes[3]) * 288) / 65536)
  const shape = rare ? 32 + (ticket % 150) : cut % 32
  return {
    variant,
    shape,
    finish,
    cut,
    outfit: bytes[5] >> 3,
    gait: Math.floor((bytes[4] * 12) / 256),
    hair: (bytes[1] % 48) + 48 * ((bytes[6] ^ bytes[2]) % 3),
    skin: (bytes[2] % 28) + 28 * ((bytes[3] ^ bytes[7]) % 3),
    coat: bytes[3] % fabric.length,
    dye: (bytes[6] << 8) | bytes[7],
    trim: bytes[4] % fabric.length,
    shoes: bytes[5] % 6,
    accessory: rare || bytes[6] < 112 ? 0 : 1 + ((bytes[6] - 112) >> 1),
    cap: bytes[7] % fabric.length,
    expressionIndex,
    expression: expressions[expressionIndex],
    hex,
  }
}

// The mask and seat caches belong to an art edition. Identity and movement
// remain shared, so choosing another edition cannot reroll a transaction.
export function createRenderer(
  guestArt,
  pigments = undefined,
  drawStyle = originalStyle,
  headwear = originalHeadwear,
  resolveTraits = traits,
) {
  const N = 128
  let frontBase
  const masks = new Map()
  const faceMasks = new Map()
  const HAIR = 1,
    FACE = 2,
    TOP = 3,
    TRIM = 4,
    SHOE = 5,
    WHITE = 6,
    INK = 7,
    CAP = 8,
    PALE = 9
  // Coordinates are in a 64-unit square. Scan-convert each cut paper shape once
  // at double resolution. The same silhouette handles drawing and picking.
  function mask(t, frame, face = false) {
    const side = frame >= 6,
      style = t.shape
    const { glasses, shade } = eyewear(t, frame)
    // Face layers are shared across poses and hairstyles. Avoid multiplying
    // the entire walk cycle by the number of expressions.
    const cache = face ? faceMasks : masks
    const key = face
      ? t.expressionIndex * 10 + Number(side) * 5 + (shade ? 1 : glasses)
      : (style < 32 ? t.cut : styles.length + (style - 32) * 4 + t.variant) * 10 + frame
    let grid = cache.get(key)
    if (grid) return grid
    // Most new masks differ only above the shoulders. Reuse the common
    // front-view face, coat and hem before adding the unique hair.
    const base = frame === 0 && !face && style < 32 && t.cut >= 32
    if (base && !frontBase) {
      grid = new Uint8Array(N * N)
      shapes(t, 0, false, { oval, box, poly, lid }, true, true)
      frontBase = grid
    }
    grid = base ? frontBase.slice() : new Uint8Array(N * N)
    function fill(y, x, end, c) {
      if (y < 0 || y >= N) return
      const row = y * N
      const from = row + Math.max(0, Math.round(x * 2)),
        to = row + Math.min(N, Math.round(end * 2))
      if (to - from < 18) for (let j = from; j < to; j++) grid[j] = c
      else grid.fill(c, from, to)
    }
    function box(x, y, w, h, c) {
      for (let j = y * 2; j < (y + h) * 2; j++) fill(j, x, x + w, c)
    }
    function oval(cx, cy, rx, ry, c) {
      for (let j = Math.floor(2 * (cy - ry)); j < 2 * (cy + ry); j++) {
        const dx = rx * Math.sqrt(Math.max(0, 1 - ((j / 2 + 0.25 - cy) / ry) ** 2))
        fill(j, cx - dx, cx + dx, c)
      }
    }
    function poly(c, ...points) {
      const hits = []
      let low = N,
        high = 0
      for (let i = 1; i < points.length; i += 2) {
        low = Math.min(low, points[i] * 2)
        high = Math.max(high, points[i] * 2)
      }
      for (let y = Math.max(0, Math.floor(low)); y < Math.min(N, high); y++) {
        hits.length = 0
        const h = y / 2 + 0.25
        for (let i = 0, k = points.length - 2; i < points.length; k = i, i += 2) {
          const a = points[k + 1],
            b = points[i + 1]
          if (a > h !== b > h) hits.push(points[k] + ((h - a) / (b - a)) * (points[i] - points[k]))
        }
        if (hits.length === 2) {
          fill(y, Math.min(hits[0], hits[1]), Math.max(hits[0], hits[1]), c)
          continue
        }
        if (hits.length === 0) continue
        hits.sort((a, b) => a - b)
        for (let i = 0; i < hits.length; i += 2) fill(y, hits[i], hits[i + 1], c)
      }
    }
    function lid(x, rx, ry, y, tilt, weight) {
      const min = Math.floor((x - rx) * 2),
        max = (x + rx) * 2
      for (let j = 48; j < 85; j++)
        for (let i = min; i < max; i++) {
          const k = j * N + i
          if (grid[k] !== WHITE && grid[k] !== 10) continue
          const delta = y + (i / 2 - x) * tilt - j / 2
          if (delta >= 0) grid[k] = delta < weight ? INK : FACE
        }
    }
    if (base) {
      if (t.cut >= 96) drawStyle(t.cut - 96, false, false, { oval, box, poly })
      else headwear(t.cut, false, false, { oval, box, poly })
    } else shapes(t, frame, face, { oval, box, poly, lid })
    if (cache.size >= (face ? 400 : 768)) cache.delete(cache.keys().next().value)
    cache.set(key, grid)
    return grid
  }

  function eyewear(t, frame) {
    const glasses =
      (frame >= 3 && frame < 6) || t.shape >= 32 || t.cut === 23 || t.accessory > 4
        ? 0
        : t.accessory
    return { glasses, shade: t.cut === 23 || glasses === 1 }
  }

  // Both renderers consume the same paths. The cabin indexes tiny masks,
  // while inspectors and street textures use antialiased vector primitives.
  function shapes(t, frame, face, { oval, box, poly, lid }, feet = true, base = false) {
    const side = frame >= 6,
      back = !side && frame >= 3,
      step = frame % 3
    const style = t.shape,
      special = style >= 32
    const { glasses, shade } = eyewear(t, frame)
    if (face) {
      const moodID = t.expressionIndex
      const mood = moods[moodID % 24]
      const glance = moodID >= 24 && moodID < 48,
        wide = moodID >= 48
      const happy = ['cheerful', 'delighted', 'excited', 'laughing'].includes(mood)
      const startled = mood === 'startled' || mood === 'surprised' || mood === 'excited'
      const lenses = glasses === 2
      if (shade || lenses) box(side ? 9 : 12, 33, side ? 34 : 40, 2, INK)
      for (const x of side ? [17] : [22, 42]) {
        const rx = side ? 8 : 10.1
        const direction = side || x > 32 ? -1 : 1
        const wary =
          (mood === 'wary' || mood === 'skeptical' || mood === 'puzzled') && direction === -1
        const tired =
          mood === 'unimpressed' ||
          mood === 'sleepy' ||
          mood === 'drowsy' ||
          mood === 'smug' ||
          mood === 'dreamy' ||
          wary
        const angry = ['focused', 'annoyed', 'determined', 'grumpy'].includes(mood)
        if (lenses || shade) oval(x, 35, rx + 1.4, 11.7, INK)
        if (shade) {
          poly(PALE, x - 6, 34, x, 26, x + 3, 26, x - 3, 34)
          continue
        }
        const ry = wide ? 11.8 : startled ? 11.6 : mood === 'amused' ? 8.3 : 10.3
        if (mood === 'laughing' || (mood === 'delighted' && direction === 1)) {
          poly(INK, x - 7, 37, x, 31, x + 7, 37, x, 34)
          continue
        }
        oval(x, 35, rx, ry, WHITE)
        const gaze = side
          ? glance
            ? 1
            : -3.1
          : glance
            ? x < 32
              ? 6
              : 1
            : (x < 32 ? 3.1 : -3.1) + (mood === 'wary' ? 3 : mood === 'curious' ? -2.6 : 0)
        oval(
          x + gaze,
          mood === 'shy'
            ? 40
            : mood === 'dreamy' || mood === 'curious' || mood === 'whistling'
              ? 33
              : tired
                ? 37.5
                : 36,
          wide ? 3.1 : startled ? 1.6 : 2.2,
          2.6,
          10,
        )
        if (tired || angry || mood === 'curious') {
          // Clip lids to the eye ellipse, leaving hair and frames intact.
          const tilt = angry
            ? 0.44 * direction
            : mood === 'curious'
              ? -0.29 * direction
              : wary
                ? -0.14
                : 0
          const y = angry
            ? 30
            : mood === 'curious'
              ? 27
              : mood === 'drowsy'
                ? 39
                : mood === 'sleepy'
                  ? 37
                  : 34
          lid(x, rx, ry, y, tilt, angry ? 2.4 : 1.4)
        }
        if (mood === 'nervous' || ((mood === 'skeptical' || mood === 'wary') && !wary))
          poly(INK, x - 7, 24, x + 2, 20, x + 7, 22, x + 2, 22.5, x - 7, 26)
        if (glasses === 3) for (const q of [-1, 1]) oval(x + q * 2.5, 46, 1.2, 1, 11)
      }
      const m = side ? 17 : 32
      if (glance && mood !== 'excited' && (moodID % 3 === 0 || mood === 'laughing'))
        poly(INK, m - 5, 48, m + 5, 46, m + 5, 48, m - 4, 50)
      else if (
        wide &&
        mood !== 'calm' &&
        mood !== 'amused' &&
        (moodID % 4 === 0 || mood === 'laughing')
      ) {
        oval(m, 48, 4, 3, INK)
        box(m - 2, 46, 4, 2, WHITE)
      } else if (wide && mood === 'amused') poly(INK, m - 6, 48, m, 49, m + 5, 46, m, 51)
      else if (wide && mood === 'calm') box(m - 4, 48, 8, 2, INK)
      else if (happy) {
        poly(INK, m - 6, 46, m + 6, 46, m + 3, 51, m - 3, 51)
        if (mood !== 'excited') box(m - 4, 46, 8, 2, WHITE)
      } else if (mood === 'whistling' || mood === 'puzzled' || mood === 'surprised')
        oval(m + (mood === 'surprised' ? 0 : 3), 48, 2, mood === 'surprised' ? 3 : 1.5, INK)
      else if (mood === 'nervous' || mood === 'grumpy' || mood === 'annoyed') {
        box(m - 5, 47, 10, 4, INK)
        box(m - 4, 48, 8, mood === 'annoyed' ? 1 : 2, WHITE)
      } else if (mood === 'shy' || mood === 'dreamy') poly(INK, m - 4, 47, m, 49, m + 4, 47, m, 51)
      else if (mood === 'amused' || mood === 'wary' || mood === 'smug' || mood === 'skeptical')
        poly(INK, m - 5, 47, m, 48, m + 6, 45, m + 4, 48, m, 50, m - 4, 49)
      else if (mood === 'startled') oval(m, 49, 2, 2, INK)
      else if (mood === 'focused' || mood === 'unimpressed')
        poly(INK, m - 5, 49, m - 2, 47, m + 4, 47, m + 5, 49, m - 2, 49)
      else if (mood === 'sleepy' || glasses === 4) box(m - 3, 48, 6, 1.5, INK)
      return
    }
    // Tiny feet alternate under the body. Frame 6 faces left before mirroring.
    if (feet)
      for (const s of [-1, 1]) {
        const lifted = step && (s === 1) === (step === 1)
        oval(32 + s * (side && step ? 11 : 7), lifted ? 56 : 59, 6, 3, SHOE)
      }
    oval(32, 49, 17, 10, TOP)
    if (side) {
      oval(46, 48, 6, 8, TRIM)
      oval(33 + (step === 1 ? 5 : step === 2 ? -5 : 0), 54, 4, 3, FACE)
    } else {
      for (const s of [-1, 1])
        oval(32 + s * 16, 52 + (step === 1 ? s : step === 2 ? -s : 0), 4, 3, FACE)
      box(31, 49, 2, 9, TRIM)
      if (!back) {
        oval(35, 55, 1, 1, WHITE)
        oval(35, 51, 1, 1, WHITE)
      }
    }
    if (t.cut >= 32) {
      oval(32, 30, 24, 23, HAIR)
      if (!back) oval(side ? 25 : 32, 34, side ? 17 : 21, 19, FACE)
      if (!base) {
        if (t.cut >= 96) drawStyle(t.cut - 96, side, back, { oval, box, poly })
        else headwear(t.cut, side, back, { oval, box, poly })
      }
    } else if (style >= 36) {
      guestArt(style - 36, side, back, { oval, box, poly }, t.variant)
    } else {
      if ([6, 14, 17, 25].includes(style)) oval(32, 35, 26, 20, style === 25 ? TOP : HAIR)
      if (style === 32)
        for (const s of [-1, 1])
          poly(
            HAIR,
            32 + s * 12,
            16,
            32 + s * 25,
            10,
            32 + s * 30,
            3,
            32 + s * 30,
            16,
            32 + s * 26,
            24,
            32 + s * 15,
            28,
          )
      if (style === 9 || style === 29 || style === 14) {
        for (const x of side || style === 9 ? [55] : [8, 56]) {
          oval(x, 22, 6, 6, TRIM)
          if (style === 14) for (let i = 0; i < 5; i++) oval(x, 27 + i * 5, 4, 4, HAIR)
          else oval(x, 30, 6, 11, HAIR)
        }
      }
      const bald = style === 11 || style === 13 || style === 22 || style === 33
      const exterior = style === 25 ? TOP : bald ? FACE : HAIR
      oval(32, 30, 24, 23, exterior)
      if (!back) oval(side ? 25 : 32, 32, side ? 17 : 22, 21, FACE)
      if (style === 34 && !back) oval(32, 36, 21, 17, WHITE)
      if (side && !special && !bald) {
        oval(46, 28, 10, 16, HAIR)
        oval(39, 36, 4, 5, FACE)
      }
      const fringe = [7, 8, 10, 17].includes(style)
      if (!bald && style < 32 && style !== 25) {
        if (!side) oval(32, 18, 21, 11, HAIR)
        else oval(34, 17, 19, 10, HAIR)
        // Recut the lower hairline to expose the forehead.
        if (!back) oval(side ? 22 : 32, 35, side ? 14 : 20, 16, FACE)
      }
      if (fringe) {
        for (let i = 0; i < 6; i++)
          oval(
            12 + 8 * i,
            18 - Math.sin((Math.PI * i) / 5) * 7,
            7 + (i % 2),
            style === 10 ? 10 : 7,
            HAIR,
          )
        if (style === 10 || style === 17) for (const x of [10, 54]) oval(x, 29, 6, 8, HAIR)
        if (style === 8) for (const x of side ? [51] : [13, 51]) oval(x, 10, 9, 9, HAIR)
      }
      switch (style) {
        case 0:
        case 1:
        case 6:
        case 14:
        case 29:
          box(13, 15, 38, style === 1 ? 9 : 6, HAIR)
          if (style === 1 || style === 14)
            poly(HAIR, 13, 22, 18, 29, 22, 22, 25, 26, 31, 20, 36, 28, 39, 21, 46, 27, 50, 21)
          if (style === 6) for (const x of [9, 49]) box(x, 22, 6, 25, HAIR)
          break
        case 2:
        case 5:
        case 9:
          oval(23, 15, 13, 8, HAIR)
          oval(44, 16, 10, 8, HAIR)
          if (style === 2) oval(31, 19, 8, 7, HAIR)
          if (style === 9) oval(44, 8, 9, 6, HAIR)
          break
        case 3:
        case 16:
        case 12:
          poly(
            HAIR,
            8,
            26,
            11,
            14,
            23,
            8,
            48,
            5,
            56,
            2,
            52,
            14,
            38,
            22,
            32,
            23,
            35,
            18,
            18,
            26,
            20,
            22,
          )
          if (style === 12) oval(28, 11, 14, 9, HAIR)
          if (style === 16) poly(HAIR, 50, 14, 59, 21, 48, 23, 44, 17)
          break
        case 4:
        case 15:
        case 31:
          poly(
            HAIR,
            9,
            22,
            7,
            9,
            17,
            14,
            19,
            4,
            27,
            11,
            33,
            1,
            38,
            10,
            47,
            4,
            46,
            14,
            56,
            10,
            52,
            24,
            39,
            19,
            34,
            25,
            26,
            19,
            16,
            24,
          )
          if (style === 15) poly(HAIR, 18, 13, 7, 5, 26, 9, 20, 0, 39, 10)
          if (style === 31) oval(38, 10, 12, 7, HAIR)
          break
        case 11:
          oval(32, 14, 18, 7, HAIR)
          break
        case 13:
          poly(HAIR, 25, 19, 24, 5, 30, 7, 33, 0, 39, 5, 41, 19, 32, 24)
          break
        case 18:
        case 19:
        case 20:
        case 21:
        case 24:
        case 27:
        case 28: {
          const brim = style === 18 || style === 19
          oval(32, 21, 24, 16, CAP)
          if (!back) oval(side ? 23 : 32, 35, side ? 15 : 20, 17, FACE)
          box(8, 18, 48, 6, style === 20 || style === 21 ? TRIM : CAP)
          if (brim) {
            oval(side ? (style === 18 ? 14 : 50) : 32, 23, 14, 3, TRIM)
            if (!back) box(30, 11, 4, 7, WHITE)
          }
          if (style === 19) {
            box(14, 18, 36, 5, TRIM)
            box(26, 12, 12, 7, CAP)
          }
          if (style === 27)
            for (const a of [21, 43]) {
              oval(a, 16, 9, 7, INK)
              oval(a, 16, 6, 4, PALE)
            }
          if (style === 21) oval(32, 6, 6, 6, TRIM)
          if (style === 28) oval(26, 13, 23, 8, CAP)
          if (style === 27 || style === 24) for (const x of [9, 55]) oval(x, 30, 5, 11, CAP)
          break
        }
        case 22:
          box(8, 17, 48, 6, TOP)
          box(8, 18, 48, 2, TRIM)
          break
        case 25:
          if (!back) oval(side ? 25 : 32, 33, side ? 17 : 20, 20, FACE)
          break
        case 26:
          oval(32, 21, 25, 17, TRIM)
          oval(32, 23, 23, 17, HAIR)
          if (!back) oval(side ? 25 : 32, 35, side ? 17 : 21, 18, FACE)
          for (const x of side ? [43] : [9, 55]) {
            oval(x, 32, 6, 10, SHOE)
            oval(x, 32, 4, 7, TRIM)
          }
          break
        case 30:
          box(12, 8, 40, 14, HAIR)
          break
        case 34:
          oval(32, 12, 10, 11, TRIM)
          break
        case 35:
          for (const x of [12, 52]) poly(HAIR, x - 4, 18, x - 6, 3, x + 6, 14)
          poly(TRIM, 27, 18, 32, 0, 37, 18)
          break
      }
      if (!back) {
        if (style >= 34)
          for (const x of side ? [17] : [22, 42]) {
            oval(x, 34, side ? 8 : 10, 10, WHITE)
            oval(side ? 14 : x + (x === 22 ? 3 : -3), 35, 2.1, 2.5, INK)
          }
        if (style === 34) {
          const m = side ? 17 : 32
          poly(12, m - 6, 44, m + 6, 44, m, 51)
        }
        if (style === 35) {
          oval(side ? 16 : 32, 47, 9, 5, 11)
          for (const d of [-3, 3]) oval((side ? 16 : 32) + d, 47, 1, 2, INK)
        }
      }
    }
    if (style >= 32 && style <= 35) {
      const center = side ? 26 : 32
      if (style === 32) {
        for (const s of [-1, 1]) {
          const ear = 32 + s * 25
          poly(TRIM, ear, 15, ear + s * 3, 9, ear + s * 2, 17, ear - s * 4, 21)
        }
      }
      if (style === 35)
        for (let i = 0; i < t.variant; i++) box(30 - i, 6 + i * 4, 4 + i * 2, 2, WHITE)
      else if (t.variant === 1) {
        for (const d of [-1, 1])
          poly(TRIM, center + d * 12, 15, center + d * 6, 16, center + d * 3, 22)
      } else if (t.variant === 2) {
        for (const d of [-1, 0, 1]) oval(center + d * 6, 16 + Math.abs(d) * 3, 2, 2, TRIM)
      } else if (t.variant === 3) {
        poly(TRIM, center, 10, center + 6, 16, center, 22, center - 6, 16)
        oval(center, 16, 2, 2, WHITE)
      }
    }
    if (!back) {
      // A four-row knitted scarf. One stitch per hex digit. The hem is
      // below every face shape, including the side view and special outfits.
      box(22, 52, 20, 5, TRIM)
      box(24, 57, 5, 2, TRIM)
      for (let j = 0; j < 64; j++) box(24 + (j % 16), 53 + (j >> 4), 1, 1, 16 + j)
    } else {
      box(25, 49, 14, 10, TRIM)
      for (let j = 0; j < 64; j++) box(28 + (j % 8), 50 + (j >> 3), 1, 1, 16 + j)
    }
  }
  function faceMask(t, frame) {
    return (frame >= 3 && frame < 6) || t.shape >= 34 ? null : mask(t, frame, true)
  }
  function tint(c) {
    const l = (c >>> 16) * 0.3 + ((c >> 8) & 255) * 0.55 + (c & 255) * 0.15
    return (Math.max(0, l - 168) << 16) | (Math.min(255, l * 1.2) << 8) | Math.round(l * 0.52)
  }
  function dye(color, seed) {
    const channel = (value, bits) => Math.max(0, Math.min(255, (value & 255) + (bits & 31) - 15))
    return (
      (channel(color >> 16, seed) << 16) |
      (channel(color >> 8, seed >> 5) << 8) |
      channel(color, seed >> 10)
    )
  }
  // The low five bits of green and blue each hold one of four distinct
  // yarn shades. Apply this *after* the theme so Matrix retains all 16.
  function stitch(base, digit) {
    return (base & 0xffe0e0) | ((4 + 8 * (digit & 3)) << 8) | (4 + 8 * (digit >> 2))
  }
  function palette(t, frame, matrix, detail = true) {
    const colors = [
      0,
      hair[t.hair],
      skin[t.skin],
      dye(fabric[t.coat], t.dye),
      fabric[t.trim],
      [0x352f39, 0x35324d, 0x442a24, 0x1d2934, 0x455273, 0x293640][t.shoes],
      0xffffff,
      0x151827,
      fabric[t.cap],
      0x9abdc7,
      0x141421,
      0xe58873,
      0xf7ae27,
    ]
    if (t.shape >= 36) {
      const [, body, dark, accent] = guests[t.shape - 36]
      colors[1] = colors[2] = body
      colors.push(dark, accent, 0x309557)
      if (t.shape >= 48 && t.shape <= 50) {
        colors[3] = t.shape === 48 ? body : accent
        colors[2] = t.shape === 50 ? body : dark
      }
    } else if (t.shape >= 32)
      colors[1] = colors[2] = [0x562c6d, 0x94d466, 0x25304b, 0xfff2e4][t.shape - 32]
    if (t.shape >= 32) {
      // Dye the existing materials, retaining the light/dark contrast of each guest.
      const mix = (base, hue, weight) => {
        const channel = (shift) =>
          Math.round(((base >>> shift) & 255) * (1 - weight) + ((hue >>> shift) & 255) * weight)
        return (channel(16) << 16) | (channel(8) << 8) | channel(0)
      }
      const enamel = [
        fabric[t.coat],
        0xffbf49,
        0x8bf6ed,
        0xff869b,
        0x9d92ff,
        0x6ec4ff,
        0xb2ef72,
        0xff703e,
        0xfdeefb,
      ][t.finish]
      colors[1] = dye(mix(colors[1], enamel, t.finish ? 0.46 : 0.3), t.dye)
      if (t.finish) colors[TRIM] = mix(colors[TRIM], enamel, 0.46)
      colors[2] = t.shape === 48 || t.shape === 49 ? dye(colors[2], t.dye) : colors[1]
      colors[12] = mix(colors[12], fabric[t.cap], 0.48)
      if (t.shape >= 36) {
        colors[13] = mix(colors[13], fabric[t.trim], 0.2)
        colors[14] = dye(mix(colors[14], fabric[t.cap], 0.42), t.dye)
      }
    }
    if (t.shape < 32) {
      colors[9] = dye(fabric[t.cap], t.dye)
      colors[10] = [0x141421, 0x243746, 0x33232a, 0x173b38][t.shoes % 4]
    }
    colors[15] = 0x309557
    if (t.shape >= 36 && pigments) pigments(t.shape - 32, colors)
    if (t.inks) Object.assign(colors, t.inks)
    if (matrix) for (let j = 1; j < colors.length; j++) colors[j] = tint(colors[j])
    const back = frame >= 3 && frame < 6
    if (detail || back)
      for (let i = 0; i < 64; i++) {
        const code = t.hex?.charCodeAt(i) ?? 48
        const digit = nibble(code)
        colors[16 + i] = back
          ? matrix
            ? tint(threads[digit])
            : threads[digit]
          : stitch(colors[TRIM], digit)
      }
    return colors
  }
  function paintPassenger(g, id, frame = 0, matrix = false, feet = true, t = resolveTraits(id)) {
    const colors = palette(t, frame, matrix)
    const css = colors.map((color) => '#' + color.toString(16).padStart(6, '0'))
    const brush = {
      box(x, y, w, h, c) {
        g.fillStyle = css[c]
        g.fillRect(x, y, w, h)
      },
      oval(x, y, rx, ry, c) {
        g.fillStyle = css[c]
        g.beginPath()
        g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
        g.fill()
      },
      poly(c, ...points) {
        g.fillStyle = css[c]
        g.beginPath()
        g.moveTo(points[0], points[1])
        for (let j = 2; j < points.length; j += 2) g.lineTo(points[j], points[j + 1])
        g.closePath()
        g.fill()
      },
      lid(x, rx, ry, y, tilt, weight) {
        g.save()
        g.beginPath()
        g.ellipse(x, 35, rx + 0.1, ry + 0.1, 0, 0, Math.PI * 2)
        g.clip()
        const a = y - rx * tilt,
          b = y + rx * tilt
        brush.poly(FACE, x - rx, 21, x + rx, 21, x + rx, b, x - rx, a)
        brush.poly(INK, x - rx, a - weight, x + rx, b - weight, x + rx, b, x - rx, a)
        g.restore()
      },
    }
    shapes(t, frame, false, brush, feet)
    if ((frame < 3 || frame >= 6) && t.shape < 34) shapes(t, frame, true, brush)
    if (t.shape < 32) {
      if (t.outfit < 8 || (t.accessory > 0 && t.accessory < 25))
        details(t, frame >= 6, frame >= 3 && frame < 6, brush)
      if (t.outfit >= 8 || t.accessory >= 25) dress(t, frame >= 6, frame >= 3 && frame < 6, brush)
    }
    return colors[SHOE]
  }
  // Tiny seats can't resolve yarn. Reuse the colors and masks of the most
  // recent cabins. The bound is independent of inventory size.
  const tinySeats = new Map()
  const queue = new Array(12000)
  let next = 0
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1
  const samples = new Map()
  const wordViews = new WeakMap()
  function drawSeat(buffer, stride, left, top, d, style, alpha) {
    // Apply display opacity at write time. Cached sprites always stay opaque.
    const mask = littleEndian ? (alpha << 24) | 0xffffff : 0xffffff00 | alpha
    // Cache the subpixel sample positions by diameter. Avoid a divide, floor
    // and four channel stores per pixel on a several-thousand-row roster.
    let index = samples.get(d)
    if (!index) {
      index = Uint8Array.from({ length: d }, (_, i) => Math.floor(((i + 0.5) * N) / d))
      samples.set(d, index)
    }
    const x0 = Math.max(0, -left),
      x1 = Math.min(d, stride - left)
    const y1 = Math.min(d, buffer.length / stride - top)
    // On subsequent draws reuse a compact packed sprite, capped at 1 KiB
    // per cached passenger. Scrolling and clipping never change its colors.
    if (style.diameter === d && d <= 16) {
      let pixels = style.pixels
      if (!pixels) {
        pixels = style.pixels = new Uint32Array(d * d)
        const { grid, face, colors } = style
        for (let y = 0; y < d; y++)
          for (let x = 0; x < d; x++) {
            const i = index[y] * N + index[x],
              c = face[i] || grid[i]
            if (c) pixels[y * d + x] = colors[c >= 16 ? TRIM : c]
          }
      }
      for (let y = Math.max(0, -top); y < y1; y++) {
        const offset = (y + top) * stride + left
        for (let x = x0; x < x1; x++) {
          const color = pixels[y * d + x]
          if (color) buffer[offset + x] = color & mask
        }
      }
      return
    }
    style.diameter = d
    style.pixels = null
    const { grid, face, colors } = style
    for (let y = Math.max(0, -top); y < y1; y++) {
      const offset = (y + top) * stride + left
      const row = index[y] * N
      for (let x = x0; x < x1; x++) {
        const i = row + index[x]
        const c = face[i] || grid[i]
        if (c) buffer[offset + x] = colors[c >= 16 ? TRIM : c] & mask
      }
    }
  }
  const noFace = new Uint8Array(N * N)
  function seatStyle(id, matrix) {
    const hit = tinySeats.get(id)
    if (hit && hit.matrix === matrix) return hit
    const t = resolveTraits(id)
    const colors = palette(t, 0, matrix, false).map((rgb) =>
      littleEndian
        ? 0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)
        : (rgb << 8) | 255,
    )
    const style = {
      diameter: 0,
      pixels: null,
      matrix,
      grid: mask(t, 0),
      face: faceMask(t, 0) ?? noFace,
      colors,
    }
    if (!hit) {
      if (queue[next] != null) tinySeats.delete(queue[next])
      queue[next] = id
      next = (next + 1) % queue.length
    }
    tinySeats.set(id, style)
    return style
  }
  function drawPassenger(
    buffer,
    id,
    frame = 0,
    matrix = false,
    stride = 64,
    left = 0,
    top = 0,
    d = 64,
    alpha = 255,
  ) {
    if (frame === 0 && d < 64 && buffer.byteOffset % 4 === 0) {
      let words = wordViews.get(buffer)
      if (!words) {
        words = new Uint32Array(buffer.buffer, buffer.byteOffset, buffer.length / 4)
        wordViews.set(buffer, words)
      }
      return drawSeat(words, stride, left, top, d, seatStyle(id, matrix), alpha)
    }
    const t = resolveTraits(id)
    const grid = mask(t, frame)
    const face = faceMask(t, frame)
    const colors = palette(t, frame, matrix)
    const sub = d === 64
    for (let y = 0; y < d; y++) {
      const target = (top + y) * stride + left
      if (top + y < 0 || (top + y) * stride >= buffer.length / 4) continue
      const row = Math.floor(((y + 0.5) * N) / d) * N
      for (let x = 0; x < d; x++) {
        if (x + left < 0 || x + left >= stride) continue
        const i = row + Math.floor(((x + 0.5) * N) / d)
        const c = face?.[i] || grid[i]
        if (!c && !sub) continue
        const offset = (target + x) * 4
        if (sub) {
          const a = face?.[i - 1] || grid[i - 1],
            b = face?.[i - N] || grid[i - N],
            e = face?.[i - N - 1] || grid[i - N - 1]
          if (!c && !a && !b && !e) continue
          if (c !== a || c !== b || c !== e) {
            const n = +!!c + +!!a + +!!b + +!!e
            for (let j = 0; j < 3; j++) {
              const k = 16 - 8 * j
              buffer[offset + j] =
                (((colors[c] >> k) & 255) +
                  ((colors[a] >> k) & 255) +
                  ((colors[b] >> k) & 255) +
                  ((colors[e] >> k) & 255)) /
                n
            }
            buffer[offset + 3] = (n * alpha) / 4
            continue
          }
        }
        const rgb = colors[c]
        buffer[offset] = rgb >>> 16
        buffer[offset + 1] = (rgb >> 8) & 255
        buffer[offset + 2] = rgb & 255
        buffer[offset + 3] = alpha
      }
    }
  }
  function passengerPixel(id, frame, x, y) {
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return false
    const t = resolveTraits(id),
      i = Math.floor(y * N) * N + Math.floor(x * N)
    return !!(mask(t, frame)[i] || faceMask(t, frame)?.[i])
  }

  return { paintPassenger, drawPassenger, passengerPixel }
}
export const { paintPassenger, drawPassenger, passengerPixel } = createRenderer(drawGuest)
