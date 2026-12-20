import { jackets, additions } from './collection.mjs'
// Geometry is indexed by cut, never by the entire combination of traits.
export const cuts = [
  'curtain bangs',
  'messy curls',
  'twin knots',
  'high fade',
  'swept locks',
  'feather cut',
  'fishtail braids',
  'pompadour',
  'bucket hat',
  'sailor cap',
  'ski goggles',
  'newsboy',
  'trapper',
  'wide brim',
  'bandanna',
  'knit roll',
  'choppy crop',
  'ringlets',
  'space buns',
  'frosted tips',
  'side part',
  'rockabilly',
  'ribbon tails',
  'high pony',
  'ranger hat',
  'flight cap',
  'miner lamp',
  'flat cap',
  'earmuffs',
  'western',
  'sport band',
  'double pom',
  'split fringe',
  'cloud curls',
  'loop braids',
  'streaked hawk',
  'windblown',
  'wolf cut',
  'locs',
  'topknot',
  'rain hat',
  'captain',
  'visor mask',
  'baker cap',
  'snow hood',
  'sun hat',
  'tied scarf',
  'rib knit',
  'blunt bangs',
  'rounded afro',
  'flower buns',
  'liberty spikes',
  'asymmetric',
  'flipped ends',
  'beaded braids',
  'hair bow',
  'fishing hat',
  'paper crown',
  'aviator',
  'page cap',
  'studio cans',
  'fedora',
  'tennis band',
  'puff beanie',
]
export const extras = [
  'none',
  'sunglasses',
  'round glasses',
  'freckles',
  'lip ring',
  'blush',
  'scar',
  'mole',
  'eye paint',
  'nose strip',
  'cheek stars',
  'monocle',
  'stubble',
  'handlebar',
  'goatee',
  'beard',
  'sideburns',
  'square frames',
  'tinted frames',
  'eye patch',
  'gold studs',
  'hoops',
  'piercings',
  'face stripes',
  'visor',
  ...additions,
]
export const outfits = [
  'coat',
  'jersey',
  'suit',
  'overalls',
  'raincoat',
  'knit',
  'hoodie',
  'striped tee',
  ...jackets,
]
export const finishes = [
  'classic',
  'gold',
  'opal',
  'rose',
  'amethyst',
  'glacier',
  'lime',
  'ember',
  'pearl',
]
for (const list of [extras, outfits, finishes]) Object.freeze(list)
const hair = 1,
  trim = 4,
  white = 6,
  ink = 7,
  hat = 8,
  shine = 9,
  gold = 12

export function headwear(cut, side, back, { box, oval, poly }) {
  const kind = cut % 16,
    v = Math.floor((cut - 32) / 16)
  const edge = [trim, shine, hat, white][v]

  const x = side ? 24 : 32
  switch (kind) {
    case 0:
      box(12, 12, 40, 9, hair)
      for (let i = 0; i < 6; i++) {
        const a = 11 + i * 7
        poly(hair, a, 15, a + 8, 15, a + v + 1, 21 + ((i + v) % 4) * 2)
      }
      break
    case 1:
      for (let i = 0; i < 9; i++) {
        const a = (i * Math.PI) / 8
        oval(32 + 22 * Math.cos(a), 25 - 15 * Math.sin(a), 7 + v, 7 + v, hair)
      }
      break
    case 2:
      for (const a of side ? [51] : [12, 52]) {
        oval(a, 12, 10, 10, hair)
        if (v === 2) oval(a, 12, 5, 5, trim)
        else box(a - 6, 17, 12, 3, edge)
        if (v === 3) for (const d of [-1, 1]) oval(a + 3 * d, 9, 3, 4, trim)
      }
      break
    case 3:
      for (let i = 0; i < 5; i++) {
        const a = 12 + i * 10,
          h = Math.abs(2 - i) * (v === 2 ? 6 : 3)
        poly(hair, a - 7, 19, a - 3 + v, 1 + h, a + 7, 19)
        poly(edge, a - 3 + v, 1 + h, a - 5, 8 + h, a + 1, 8 + h)
      }
      break
    case 4:
      poly(hair, 8, 23, 13, 11, 50, 2, 57, 5, 47, 18, 22, 26, 27, 19)
      poly(edge, 19, 19, 51, 5, 37, 15)
      if (v > 1) oval(53, 28, 5, 15, hair)
      break
    case 5:
      oval(24, 13, 16, 10, hair)
      for (const d of [-1, 1])
        poly(
          hair,
          32 + d * 20,
          16,
          32 + d * 30,
          33 + v * 4,
          32 + d * 20,
          33,
          32 + d * 25,
          44,
          32 + d * 19,
          40,
        )
      break
    case 6:
      for (const a of side ? [51] : [10, 54]) {
        for (let i = 0; i < 6; i++)
          oval(a + (i % 2) * 2, 20 + i * 6, 5, 5, i === 4 || (v === 3 && i === 2) ? edge : hair)
        if (v === 1) box(a - 6, 44, 13, 3, edge)
      }
      break
    case 7:
      if (v === 0) oval(23, 11, 18, 10, hair)
      else if (v === 1) oval(48, 13, 12, 12, hair)
      else if (v === 2) oval(32, 7, 10, 7, hair)
      else for (const d of [-1, 1]) poly(trim, 32, 12, 32 + d * 12, 3, 32 + d * 12, 21)
      break
    case 8:
    case 13:
      poly(hat, 10, 19, 17, 4 + v, 47, 4 + v, 54, 19)
      box(12, 14, 40, 5, trim)
      oval(32, 21, kind === 8 ? 27 : 31, 3 + v, hat)
      if (kind === 8) for (const a of [17, 47]) oval(a, 11, 1.5, 1.5, gold)
      break
    case 9:
      if (v === 3) poly(hat, 10, 21, 9, 4, 23, 12, 32, 1, 41, 12, 55, 4, 54, 21)
      else oval(32, 13, 24, 10, v === 0 ? white : hat)
      box(9, 16, 46, 6, ink)
      if (v === 2) box(12, 9, 40, 6, white)
      oval(x, 15, 4, 4, gold)
      break
    case 10:
      oval(32, 18, 24, 15, hat)
      box(7, 13, 50, 7, ink)
      if (v === 2) {
        box(x - 16, 10, 32, 12, trim)
        box(x - 13, 13, 26, 6, ink)
        box(x - 12, 13, 10, 2, white)
      } else if (v === 1) {
        oval(x, 16, 9, 9, trim)
        oval(x, 16, 6, 6, white)
      } else
        for (const a of side ? [19] : [21, 43]) {
          oval(a, 17, 11, 7, trim)
          oval(a, 17, 9, 5, v === 3 ? gold : ink)
          box(a - 5, 14, 5, 2, shine)
        }
      break
    case 11:
      oval(31, 14, 25, 11, hat)
      oval(side ? 17 : 32, 22, 17 + v, 4, trim)
      box(31, 4, 2, 13, edge)
      break
    case 12:
      oval(32, 20, 26, 16, hat)
      if (!back) oval(side ? 24 : 32, 35, side ? 16 : 20, 17, 2)
      for (const a of side ? [49] : [9, 55]) {
        oval(a, 31, 7, 11, trim)
        oval(a, 31, 5, 8, v === 3 ? ink : edge)
      }
      break
    case 14:
      box(8, 15, 48, 8, trim)
      box(8, 17 + v, 48, 2, edge)
      if (v % 2 === 0) poly(trim, 51, 19, 61, 14, 57, 22, 62, 29, 51, 23)
      break
    case 15:
      oval(32, 16, 23, 13, hat)
      box(8, 16, 48, 8, trim)
      if (v === 2) box(11, 10, 42, 4, trim)
      if (v % 2) for (const a of v === 1 ? [17, 47] : [32]) oval(a, 7, 7, 7, white)
      for (let i = 12; i < 55; i += 6) box(i, 17, 2, 6, hat)
      break
  }
  if (kind < 8 && !back) {
    if (v === 0) poly(shine, 16, 15, 22, 10, 28, 10, 23, 13)
    if (v === 1) for (const a of [43, 47]) box(a, 14, 2, 7, trim)
    if (v === 2) poly(trim, 23, 8, 33, 7, 24, 20)
    if (v === 3) oval(45, 18, 4, 3, hat)
  }
}
export function details(t, side, back, { box, oval, poly }) {
  const x = side ? 17 : 32
  for (const d of [-1, 1]) {
    const a = 32 + d * 12
    switch (t.outfit) {
      case 1:
      case 4:
        box(a - 3, 55, 6, 2, t.outfit === 1 ? white : gold)
        break
      case 2:
        poly(white, a - 3, 52, a + 3, 52, a, 58)
        break
      case 3:
        box(a - 3, 51, 6, 7, trim)
        oval(a, 55, 1, 1, gold)
        break
      case 5:
      case 7:
        for (const h of [52, 56]) box(a - 3, h, 6, 1.5, t.outfit === 5 ? hat : trim)
        break
      case 6:
        oval(a, 52, 3, 4, trim)
        box(a - 1, 53, 2, 4, white)
        break
    }
  }
  if (back) return
  const a = t.accessory
  const cheek = side ? [27] : [15, 49]
  for (const c of cheek) {
    if (a === 5) oval(c, 44, 4, 2, 11)
    if (a === 8 || a === 23) for (const y of [42, 45]) box(c - 3, y, 6, 1.5, a === 8 ? ink : trim)
    if (a === 10) {
      box(c - 3, 43, 6, 2, gold)
      box(c - 1, 41, 2, 6, gold)
    }
    if (a === 16) box(c - 2, 37, 4, 9, hair)
    if (a >= 20 && a <= 22) {
      oval(c, 45, 2, 2, gold)
      if (a === 21) oval(c, 45, 1, 1, ink)
      if (a === 22) oval(c + 2, 42, 1.5, 1.5, white)
    }
  }
  switch (a) {
    case 4:
      oval(x + 2, 50, 1.5, 1.5, gold)
      break
    case 6:
      poly(11, x + 7, 40, x + 13, 47, x + 9, 46)
      break
    case 7:
      oval(x + 9, 45, 1.4, 1.4, ink)
      break
    case 9:
      box(x - 4, 42, 8, 3, 11)
      box(x - 2, 42, 4, 3, white)
      break
    case 11:
      oval(x + 10, 35, 9, 10, gold)
      oval(x + 10, 35, 7, 8, white)
      oval(x + 7, 35, 2, 2, ink)
      break
    case 12:
      for (let i = 0; i < 7; i++) oval(x - 9 + i * 3, 49 + (i % 2), 0.8, 0.9, hair)
      break
    case 13:
      for (const d of [-1, 1]) oval(x + d * 4, 46, 5, 2, hair)
      break
    case 14:
      poly(hair, x - 5, 49, x, 52, x + 5, 49, x + 3, 52, x - 3, 52)
      break
    case 15:
      poly(hair, x - 12, 43, x - 4, 49, x + 4, 49, x + 12, 43, x + 9, 51, x - 9, 51)
      break
    case 17:
    case 18:
      box(x - 8, 33, 16, 2, ink)
      for (const c of side ? [17] : [22, 42]) {
        box(c - 9, 29, 18, 13, ink)
        box(c - 7, 31, 14, 9, a === 17 ? white : hat)
        oval(c + (c > 32 ? -2 : 2), 35, 2, 2, ink)
      }
      break
    case 19:
      oval(side ? 17 : 42, 35, 10, 10, ink)
      poly(ink, 10, 27, 52, 36, 52, 39, 10, 30)
      break
    case 24:
      box(side ? 9 : 12, 29, side ? 22 : 40, 12, ink)
      box(side ? 10 : 14, 32, side ? 19 : 36, 4, trim)
      break
  }
}
