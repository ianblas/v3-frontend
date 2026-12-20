import { visitors, visitor } from './visitors.mjs'
import { newGuests, drawNewGuest } from './newGuests.mjs'
// Each guest uses three spot colors plus the transaction's clothing colors.
// These shapes are shared by the vector painter and the cabin's indexed masks.
export const guests = [
  ['Raccoon bandit', 0x88919e, 0x343446, 0xece5d9],
  ['Courier pigeon', 0x9faeca, 0x296e78, 0xad6039],
  ['Axolotl', 0xffb6cd, 0xf24c85, 0xff879a],
  ['Capybara', 0xc7874e, 0x75432e, 0xeeae68],
  ['CRT robot', 0xeee1bb, 0x384055, 0x68f2ce],
  ['Wind-up robot', 0x98c8d9, 0x345073, 0xed5148],
  ['Jellyfish astronaut', 0xc0eeff, 0x304076, 0xfa89d2],
  ['Trench coat aliens', 0x9ee464, 0x354353, 0xc79153],
  ['Vending machine', 0xe64251, 0x292c55, 0x89e6ea],
  ['Traffic cone', 0xff6626, 0xbc3923, 0xffefd1],
  ['Black hole', 0x161326, 0x8550ec, 0xffb345],
  ['Walking aquarium', 0x54d7e6, 0x244566, 0x1795bf],
  ['Moonboy', 0xd3effc, 0xffd8c2, 0xfff3cf],
  ['Man in Block', 0x201c1d, 0x795742, 0x393535],
  ['Genesis Alien', 0x88e982, 0x25222b, 0xff6e72],
  ...newGuests,
  ...visitors,
]
const body = 1,
  trim = 4,
  white = 6,
  ink = 7,
  gold = 12,
  dark = 13,
  accent = 14

export function drawGuest(index, side, back, { oval, poly, box }, variant) {
  if (index >= 46) return visitor(index - 46, side, back, { oval, poly, box }, variant)
  if (index >= 15) return drawNewGuest(index - 15, side, back, { oval, poly, box }, variant)
  // Keep the profile inside the helmet, collar or glass.
  const inset = index === 6 || index === 7 || index === 11
  const x = side ? (inset ? 27 : 22) : 32
  // Markings stay inside the existing cutout, preserving shared hover outlines.
  function crest(cx, cy, color = trim) {
    if (variant === 1) {
      for (const d of [-1, 1]) poly(color, cx + d * 8, cy - 3, cx + d * 3, cy - 3, cx, cy + 4)
    } else if (variant === 2) {
      for (const d of [-1, 0, 1]) oval(cx + d * 6, cy + Math.abs(d) * 2, 2, 2, color)
    } else if (variant === 3) {
      poly(color, cx, cy - 5, cx + 5, cy, cx, cy + 5, cx - 5, cy)
      oval(cx, cy, 1.6, 1.6, white)
    }
  }
  const eyes = (y, spacing = 9, r = 7) => {
    for (const a of side ? [x - 3] : [x - spacing, x + spacing]) {
      oval(a, y, r, r + 1, white)
      oval(
        a + (side ? -2 : a < x ? 1 : -1) + (variant === 1 ? 1 : 0),
        y - (variant === 2 ? 2 : 0),
        2,
        variant === 3 ? 1.6 : 2.6,
        ink,
      )
    }
  }
  const panel = (y, h) => {
    poly(dark, 9, y, 51, y, 56, y + 5, 56, y + h, 9, y + h)
    box(9, y, side ? 24 : 43, h - 3, body)
    if (back) for (let i = 0; i < 3; i++) box(18, y + 9 + 5 * i, 26, 2, dark)
  }
  switch (index) {
    // TxStreet Genesis cutouts, using the original hood, shades and eyes.
    case 12:
      oval(32, 29, 26, 27, body)
      crest(side ? 25 : 32, 11)
      if (back) return
      oval(side ? 20 : 32, 35, side ? 14 : 20, 18, dark)
      poly(
        accent,
        x - 16,
        29,
        x - 13,
        20,
        x + 11,
        19,
        x + 16,
        28,
        x + 4,
        25,
        x + 7,
        29,
        x - 6,
        26,
        x - 8,
        29,
      )
      eyes(38, 9, 9)
      return
    case 13:
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        oval(32 + Math.cos(a) * 19, 25 + Math.sin(a) * 17, 8, 8, body)
      }
      oval(32, 26, 24, 23, body)
      crest(side ? 25 : 32, 12, accent)
      if (back) return
      oval(side ? 26 : 32, 36, side ? 19 : 21, 19, dark)
      eyes(37, 9, 9)
      box(9, 36, 46, 3, ink)
      for (const a of side ? [17] : [21, 43]) {
        poly(ink, a - 11, 36, a + 11, 36, a + 7, 47, a + 2, 49, a - 7, 48)
        for (const k of [-5, 0])
          poly(variant ? trim : white, a + k, 38, a + k + 3, 38, a + k, 46, a + k - 3, 46)
      }
      return
    case 14:
      oval(32, 25, 26, 23, body)
      crest(side ? 24 : 32, 18, dark)
      poly(body, 6, 25, 58, 25, 52, 42, side ? 23 : 32, 56, 12, 43)
      if (back) return
      for (const s of side ? [1] : [-1, 1]) {
        const a = side ? 21 : 32 + s * 12
        for (let j = -7; j <= 7; j++)
          oval(a + j, 40 - j * s * 0.51, 3, Math.sqrt(55 - j * j) * 0.62, dark)
        oval(a + 4, 37, 2, 2, white)
        oval(a + 1, 39, 1, 1, white)
      }
      return
    case 0:
      oval(51, 47, 10, 8, dark)
      box(50, 40, 5, 14, body)
      for (const a of [15, 49]) {
        oval(a, 16, 10, 12, dark)
        oval(a, 16, 7, 8, accent)
      }
      oval(32, 32, 25, 21, body)
      crest(side ? 25 : 32, 19, accent)
      if (back) break
      poly(accent, 6, 30, 32, 41, 58, 30, 53, 44, 32, 52, 11, 44)
      poly(dark, 7, 23, 32, 28, 55, 23, 51, 37, 39, 44, 29, 40, 17, 44, 7, 35)
      eyes(33, 10, 8)
      oval(x, 44, 9, 6, accent)
      oval(x, 42, 5, 3, ink)
      break
    case 1:
      oval(33, 34, 21, 22, dark)
      oval(31, 25, 19, 19, body)
      crest(side ? 25 : 31, 13)
      oval(33, 45, 14, 7, body)
      if (!back) {
        eyes(25, 8, 7)
        poly(gold, x - 8, 34, x + 5, 32, side ? 3 : 32, 41)
      }
      poly(accent, 15, 36, 18, 35, 45, 52, 42, 55)
      box(38, 43, 18, 13, accent)
      box(40, 39, 14, 9, white)
      poly(ink, 40, 39, 47, 43, 54, 39, 47, 45)
      box(38, 47, 18, 3, gold)
      break
    case 2:
      for (const s of [-1, 1]) {
        for (const y of [9, 24, 40]) {
          const a = 32 + s * 25
          poly(dark, 32 + s * 15, 25, a, y - 5, a + s * 5, y - 3, a + s * 2, y + 5, 32 + s * 15, 33)
          oval(a, y, 4, 4, accent)
        }
      }
      oval(32, 30, 23, 21, body)
      crest(side ? 25 : 32, 16, accent)
      if (back) break
      eyes(29, 10, 7)
      for (const a of side ? [32] : [15, 49]) oval(a, 39, 4, 2, accent)
      poly(ink, x - 6, 39, x, 42, x + 6, 39, x + 4, 43, x, 44, x - 4, 43)
      break
    case 3:
      for (const a of [16, 48]) {
        oval(a, 16, 6, 7, dark)
        oval(a, 17, 4, 5, accent)
      }
      oval(32, 32, 23, 21, body)
      oval(33, 10, 9, 8, gold)
      oval(39, 4, 5, 2, 15)
      if (variant === 1) oval(29, 8, 3, 2, white)
      if (variant === 2) for (const a of [28, 32, 36]) oval(a, 11, 1.4, 2, ink)
      if (variant === 3) box(24, 8, 16, 4, trim)
      if (back) break
      for (const a of side ? [17] : [19, 45]) {
        oval(a, 31, 4, 2, ink)
        box(a - 4, 28, 8, 3, body)
      }
      oval(x, 42, 12, 9, accent)
      oval(x, 38, 7, 4, dark)
      box(x - 1, 40, 2, 6, ink)
      box(x - 4, 45, 8, 1.5, ink)
      break
    case 4:
      poly(ink, 19, 4, 32, 15, 44, 3, 46, 4, 32, 19, 17, 5)
      oval(18, 4, 3, 3, gold)
      oval(45, 4, 3, 3, gold)
      panel(13, 40)
      if (back) break
      box(12, 17, side ? 18 : 32, 28, dark)
      for (const a of side ? [19] : [22, 34]) {
        if (variant === 1) box(a - 2, 27, 8, 3, accent)
        else if (variant === 2) {
          box(a - 2, 26, 8, 3, accent)
          box(a, 23, 3, 9, accent)
        } else if (variant === 3) {
          oval(a + 1, 28, 4, 4, accent)
          oval(a + 1, 28, 2, 2, dark)
        } else box(a, 24, 3, 8, accent)
      }
      box(side ? 18 : 25, 36, side ? 6 : 7, 2, accent)
      if (!side) for (const y of [21, 31]) oval(48, y, 2.5, 2.5, ink)
      break
    case 5:
      box(30, 6, 4, 11, gold)
      for (const a of [27, 37]) {
        oval(a, 6, 6, 6, gold)
        oval(a, 6, 3, 3, ink)
      }
      box(5, 25, 54, 14, accent)
      panel(15, 37)
      if (back) break
      for (const a of side ? [21] : [21, 40]) {
        oval(a, 28, 8, 8, dark)
        oval(a, 28, 6, 6, white)
        oval(a - 1, 28, 3, 3, ink)
        if (variant) box(a - 6, 22, 12, variant * 2, trim)
      }
      box(x - 8, 39, 16, 6, dark)
      for (let j = -6; j <= 6; j += 4) box(x + j, 40, 2, 4, white)
      break
    case 6:
      oval(32, 28, 26, 26, body)
      oval(32, 28, 23, 23, dark)
      if (!back) {
        for (let i = -2; i <= 2; i++) {
          const a = x + i * 6
          poly(accent, a - 2, 31, a + 2, 31, a + 3, 39, a, 46, a - 2, 45, a, 39)
        }
        oval(x, 26, 16, 13, accent)
        crest(x, 18, body)
        eyes(27, 6, 5)
      } else box(22, 20, 20, 14, body)
      for (const a of [6, 52]) box(a, 26, 7, 12, trim)
      oval(22, 10, 5, 2, white)
      break
    case 7:
      poly(accent, 12, 55, 17, 24, 47, 24, 53, 55)
      poly(dark, 10, 24, 54, 24, 32, 49)
      for (const y of [15, 36]) {
        oval(x, y, 13, 11, body)
        if (!back)
          for (const a of side ? [x - 5] : [x - 6, x + 6]) {
            oval(a, y, 4, 5, ink)
            oval(a - 1, y - 1, 1, 1, white)
          }
      }
      poly(dark, x - 13, 10, x - 9, 1, x + 7, 1, x + 13, 10)
      box(x - 20, 8, 39, 4, ink)
      if (variant) box(x - 8, 8 - variant, 16, variant, trim)
      crest(32, 43)
      poly(accent, 11, 34, 32, 47, 53, 34, 46, 53, 17, 53)
      box(14, 49, 36, 3, dark)
      break
    case 8:
      panel(6, 48)
      if (back) break
      box(12, 10, side ? 17 : 36, 25, dark)
      for (const y of [13, 24]) {
        for (let a = 15; a < (side ? 28 : 45); a += 8) {
          box(a, y, 5, 8, (a + y + variant) % 4 === 0 ? trim : y === 13 ? accent : gold)
          box(a, y + 2, 5, 2, white)
        }
        box(13, y + 8, side ? 15 : 34, 1, body)
      }
      box(14, 39, side ? 14 : 23, 8, ink)
      if (!side) box(41, 38, 6, 4, accent)
      break
    case 9:
      poly(body, 9, 49, 27, 4, 37, 4, 55, 49)
      poly(accent, 20, 21, 24, 12, 40, 12, 44, 21)
      poly(accent, 11, 44, 14, 37, 50, 37, 53, 44)
      if (variant) box(23, 17 - variant, 18, variant + 1, trim)
      if (!back) eyes(29, 7, 6)
      box(5, 47, 54, 5, dark)
      break
    case 10:
      poly(trim, 29, 46, 49, 49, 62, 40, 59, 47, 63, 50, 50, 55, 29, 51)
      oval(32, 27, 24, 24, dark)
      oval(32, 27, 21, 21, accent)
      oval(32, 27, 18, 18, body)
      poly(gold, 1, 35, 19, 28, 46, 24, 62, 18, 52, 25, 21, 32)
      if (!back) for (const a of side ? [21] : [26, 38]) oval(a, 22, 2, 4, white)
      for (let i = 0; i < variant; i++) oval(25 + i * 7, 39 - i, 2, 2, accent)
      oval(10, 10, 2, 2, white)
      oval(56, 37, 2, 2, white)
      break
    case 11:
      box(9, 14, 46, 35, accent)
      box(9, 14, side ? 23 : 43, 30, body)
      box(7, 9, 50, 6, dark)
      box(7, 45, 50, 6, dark)
      for (const a of [13, 17, 48]) poly(15, a - 2, 45, a, 31, a + 3, 45)
      if (back) break
      poly(gold, x + 4, 30, x + 15, 24, x + 15, 38)
      oval(x - 2, 31, 10, 7, gold)
      for (let i = 0; i < variant; i++) box(x + i * 3, 26, 1.5, 10, trim)
      oval(x - 6, 30, 4, 4, white)
      oval(x - 7, 30, 2, 2, ink)
      oval(x - 10, 20, 3, 3, white)
      oval(x - 15, 25, 1.5, 1.5, white)
  }
}
