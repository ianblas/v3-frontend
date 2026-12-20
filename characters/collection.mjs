// Twelve treatments cross sixteen distinct hair silhouettes. Keep the sides
// visible below each crown, so the choice also reads at street scale.
const bases =
  'marcel wave|bubble braids|curly fade|shag|side plait|side shave|jelly cut|flared bob|rope twists|swoop|twin tails|coily bob|mullet|curly puffs|razor bob|barrel rolls'.split(
    '|',
  )
const tops =
  'natural|silk wrap|slope beanie|racing cap|flower crown|stereo|field hat|flying goggles|chef toque|bandana|folded paper hat|sprout'.split(
    '|',
  )
export const looks = tops.flatMap((top) => bases.map((b) => b + ' · ' + top))
const H = 1,
  T = 4,
  W = 6,
  I = 7,
  C = 8,
  S = 9,
  G = 12
export function style(i, side, back, { oval, poly, box }) {
  const k = i % 16,
    top = i >> 4
  const x = side ? 23 : 32
  const edges = side ? [1] : [-1, 1]
  for (const d of edges) {
    const a = 32 + d * 21
    switch (k) {
      case 0:
        for (let j = 0; j < 3; j++) oval(a + d * (j % 2) * 3, 23 + 8 * j, 6, 7, H)
        break
      case 1:
        for (let j = 0; j < 4; j++) {
          oval(a + 3 * d, 25 + j * 8, 5.5 - j * 0.6, 5, H)
          box(a + 3 * d - 3, 28 + j * 8, 6, 2, C)
        }
        break
      case 2:
        oval(a, 19, 7, 10, H)
        box(a - 2, 25, 4, 2, T)
        break
      case 3:
        poly(
          H,
          a - d * 8,
          15,
          a + 5 * d,
          21,
          a + 8 * d,
          43,
          a + d,
          38,
          a + 3 * d,
          48,
          a - 3 * d,
          41,
        )
        break
      case 4:
        if (d === 1) for (let j = 0; j < 6; j++) oval(54 + (j % 2) * 4, 23 + j * 5, 4, 5, H)
        break
      case 5:
        if (d === 1) {
          oval(53, 26, 7, 18, H)
          poly(T, 52, 20, 57, 23, 53, 36)
        } else {
          box(8, 23, 6, 3, T)
          box(8, 29, 5, 2, T)
        }
        break
      case 6:
        oval(a, 22, 8, 11, H)
        for (let j = 0; j < 3; j++) box(a - 3 + j * 3, 26, 2, 21 - j * 3, H)
        break
      case 7:
        poly(H, a - d * 5, 14, a + d * 2, 14, a + 10 * d, 45, a - 3 * d, 45)
        break
      case 8:
        for (let j = 0; j < 3; j++) {
          const u = a + d * (j * 3 - 1)
          box(u - 2, 21, 4, 18 + j * 4, H)
          box(u - 2, 35 + j * 4, 4, 3, G)
        }
        break
      case 9:
        oval(a, 20, 5, 13, H)
        break
      case 10:
        oval(a + 3 * d, 25, 6, 12, H)
        poly(H, a, 26, a + 10 * d, 45, a, 42)
        box(a - 2, 25, 9, 4, C)
        break
      case 11:
        for (let j = 0; j < 4; j++) oval(a + 3 * d, 18 + j * 7, 7, 7, H)
        break
      case 12:
        poly(H, a - 3 * d, 24, a + 5 * d, 26, a + 7 * d, 51, a, 48)
        break
      case 13:
        oval(a + d * 2, 20, 9, 13, H)
        oval(a + 4 * d, 28, 6, 9, H)
        break
      case 14:
        poly(H, a - 4 * d, 16, a + 7 * d, 27, a - d * 2, 48)
        break
      case 15:
        oval(a, 22, 8, 8, H)
        oval(a, 22, 4, 4, T)
        oval(a, 22, 2, 2, H)
    }
  }
  if (!back) {
    if (k === 2 || k === 11 || k === 13) for (let j = -2; j <= 2; j++) oval(x + j * 7, 15, 6, 7, H)
    else if (k === 9 || k === 5 || k === 12)
      poly(H, x - 16, 12, x + 16, 11, x + 21, 27, x + 10, 20, x + 11, 25)
    else if (k % 2 === 0)
      poly(H, x - 16, 13, x + 17, 13, x + 16, 22, x + 1, 19, x - 10, 24, x - 9, 20, x - 16, 22)
    else for (const d of [-1, 1]) oval(x + d * 10, 14, 11, 7, H)
  }
  switch (top) {
    case 0:
      if (k === 9 || k === 15) oval(36, 10, 15, 9, H)
      break
    case 1:
      oval(32, 14, 24, 12, C)
      box(8, 14, 48, 5, T)
      oval(50, 9, 8, 6, T)
      break
    case 2:
      poly(C, 9, 18, 18, 5, 44, 1, 55, 15)
      box(7, 13, 50, 8, T)
      box(36, 15, 8, 4, W)
      break
    case 3:
      oval(32, 14, 23, 12, T)
      box(9, 13, 46, 6, T)
      box(back ? 20 : 2, 17, 42, 4, C)
      box(27, 5, 5, 12, W)
      break
    case 4:
      for (let j = -2; j <= 2; j++) {
        const a = 32 + 10 * j,
          y = 10 + j * j * 2
        oval(a, y, 6, 6, j % 2 ? C : W)
        oval(a, y, 2, 2, G)
      }
      break
    case 5:
      oval(32, 13, 23, 11, I)
      oval(32, 16, 22, 11, H)
      for (const d of edges) {
        oval(32 + d * 24, 29, 7, 10, I)
        oval(32 + d * 24, 29, 4, 7, C)
      }
      break
    case 6:
      poly(C, 12, 17, 19, 4, 44, 4, 52, 17)
      box(13, 12, 38, 5, T)
      oval(32, 18, 31, 3, C)
      break
    case 7:
      box(8, 12, 48, 6, T)
      if (!back)
        for (const d of [-1, 1]) {
          oval(x + d * 10, 14, 10, 8, I)
          oval(x + d * 10, 14, 8, 6, S)
          box(x + d * 10 - 4, 11, 5, 2, W)
        }
      break
    case 8:
      box(15, 8, 34, 10, W)
      for (const d of [-1, 0, 1]) oval(32 + d * 13, 9, 10, 8, W)
      box(15, 16, 34, 3, C)
      break
    case 9:
      box(8, 12, 48, 8, C)
      for (let a = 12; a < 55; a += 8) oval(a, 16, 1.5, 1.5, W)
      poly(C, 51, 18, 62, 10, 58, 20, 62, 25)
      break
    case 10:
      poly(W, 8, 18, 32, 1, 56, 18)
      poly(S, 32, 1, 34, 17, 49, 17)
      box(7, 16, 50, 5, W)
      break
    case 11:
      box(31, 5, 2, 8, 15)
      oval(26, 6, 7, 4, 15)
      oval(38, 4, 6, 4, 15)
      break
  }
}
export const jackets =
  'varsity|track jacket|cuffed denim|sherpa|tuxedo|racing suit|sailor|fleece|checkerboard|puffer|utility vest|bow tie|dungarees|poncho|herringbone|suspenders|flight suit|kimono|reflective shell|bike jersey|toggle coat|baseball shirt|knight mail|quilted coat'.split(
    '|',
  )
export const additions =
  'cat eyes|amber aviators|half moons|ski shades|pixel shades|rose glasses|wire rectangles|star lenses|mint earbuds|studio cans|radio headset|gold drops|pearl drops|lightning bolts|diamond studs|silver hoops|plaster|constellation|twin hearts|sunburst|war paint|cheek bolts|checker paint|teardrop|pencil moustache|walrus|soul patch|mutton chops|fork beard|salt and pepper|chin tuft|curled moustache|maple pin|flower pin|star clip|safety pins|feather|hair sticks|twin bows|barrettes|Ether pin|block pin|cherry clips|moon clip|rainbow clips|paper plane|eye of the sun|peace badge'.split(
    '|',
  )
export function dress(t, side, back, { oval, box, poly }) {
  const o = t.outfit - 8
  if (o >= 0)
    for (const d of [-1, 1]) {
      const x = 32 + 12 * d,
        b = [W, C, G][Math.floor(o / 8)]
      const c = [T, I, W][Math.floor(o / 8)]
      switch (o % 8) {
        case 0:
          box(x - 3, 51, 6, 7, c)
          if (o === 8) for (let j = 0; j < 2; j++) box(x - 3 + j * 3, 52 + j * 3, 3, 3, b)
          else box(x - 3, 54, 6, 2, b)
          break
        case 1:
          for (let y = 51; y <= 56; y += 3) box(x - 3, y, 6, 2, b)
          if (o === 17) poly(I, x - 3, 49, x + 4, 55, x, 57)
          break
        case 2:
          box(x - 3, 52, 6, 5, b)
          box(x - 3, 52, 6, 2, c)
          oval(x, 55, 1, 1, c)
          break
        case 3:
          oval(x, 54, 4, 4, b)
          if (o === 11) poly(c, x, 54, x + d * 5, 51, x + d * 5, 57)
          else oval(x, 54, 2, 2, c)
          break
        case 4:
          poly(b, x - 4, 50, x + 4, 50, x, 58)
          box(x - 1, 51, 2, 5, c)
          break
        case 5:
          box(x - 3, 51, 6, 6, c)
          poly(b, x - 3, 51, x + 3, 56, x + 3, 58, x - 3, 53)
          break
        case 6:
          for (let j = 0; j < 2; j++)
            poly(b, x - 3, 51 + j * 3, x, 53 + j * 3, x + 3, 51 + j * 3, x, 55 + j * 3)
          break
        case 7:
          box(x - 2, 50, 4, 8, b)
          oval(x, 55, 1.5, 1.5, c)
      }
    }
  const n = t.accessory - 25
  if (n < 0 || back) return
  const k = n % 8,
    x = side ? 17 : 32
  if (n < 8) {
    const c = [I, G, I, C, I, 11, S, G][k]
    box(x - 7, 33, 14, 2, c)
    for (const a of side ? [17] : [22, 42]) {
      if (k === 0) poly(I, a - 11, 27, a + 11, 27, a, 40)
      if (k === 4 || k === 6) {
        box(a - 10, 30, 20, 11, c)
        box(a - 8, 32, 16, 7, k === 4 ? I : W)
        if (k === 4) {
          box(a - 5, 31, 2, 3, W)
          box(a - 3, 34, 2, 3, W)
        }
      } else {
        oval(a, 35, 10, k === 2 ? 5 : 9, c)
        oval(a, 35, 8, k === 2 ? 3 : 7, [W, S, W, I, I, 11, W, I][k])
      }
      if (k === 7)
        poly(
          G,
          a,
          29,
          a + 2,
          34,
          a + 6,
          34,
          a + 2,
          37,
          a + 3,
          41,
          a,
          38,
          a - 4,
          41,
          a - 2,
          36,
          a - 6,
          34,
          a - 2,
          34,
        )
      else if (k !== 3 && k !== 4) oval(a + (a > 32 ? -2 : 2), 35, 2, 2, I)
    }
  } else if (n < 16)
    for (const a of side ? [42] : [11, 53]) {
      if (k < 3) {
        oval(a, 36, k ? 6 : 3, k ? 9 : 5, k === 0 ? W : I)
        oval(a, 36, 3, 4, k === 1 ? C : 15)
        if (k === 2 && a > 30) poly(I, a, 39, x + 7, 47, x + 7, 49, a, 43)
      } else if (k === 5)
        poly(G, a, 40, a + 4, 40, a, 45, a + 3, 45, a - 4, 52, a - 1, 46, a - 4, 46)
      else if (k === 6) poly(S, a, 40, a + 4, 44, a, 49, a - 4, 44)
      else {
        oval(a, 42, 2, 2, G)
        oval(a, 47, 3, 4, k === 3 ? G : k === 4 ? W : S)
        if (k === 7) oval(a, 47, 1.5, 2, I)
      }
    }
  else if (n < 24)
    for (const a of side ? [28] : [15, 49]) {
      if (k === 0) {
        box(a - 4, 43, 8, 4, 11)
        box(a - 2, 43, 4, 4, W)
      }
      if (k === 1) for (let j = 0; j < 4; j++) oval(a - 4 + j * 2, 44 + (j % 2) * 2, 1, 1, W)
      if (k === 2) {
        oval(a - 1.5, 44, 2, 2, 11)
        oval(a + 1.5, 44, 2, 2, 11)
        poly(11, a - 3, 45, a + 3, 45, a, 49)
      }
      if (k === 3) {
        box(a - 4, 44, 8, 1, G)
        box(a, 41, 1, 8, G)
        oval(a, 45, 2, 2, G)
      }
      if (k === 4) poly(T, a - 5, 42, a + 4, 44, a + 2, 48, a - 4, 46)
      if (k === 5) poly(G, a, 40, a + 3, 40, a, 45, a + 3, 45, a - 3, 50, a - 1, 46, a - 3, 46)
      if (k === 6) {
        box(a - 3, 43, 3, 3, I)
        box(a, 46, 3, 3, I)
      }
      if (k === 7 && a > 20) {
        poly(S, a, 41, a - 2, 46, a + 2, 46)
        oval(a, 46, 2, 2, S)
      }
    }
  else if (n < 32)
    for (const d of [-1, 1]) {
      const a = x + d * 5
      if (k === 0) box(a - 4, 46, 8, 1.5, H)
      if (k === 1 || k === 7) {
        oval(a, 46, 6, k === 1 ? 3 : 2, H)
        if (k === 7) oval(a + d * 6, 44, 2, 3, H)
      }
      if (k === 2) box(x - 2, 50, 4, 2, H)
      if (k === 3) oval(x + d * 13, 44, 4, 7, H)
      if (k === 4) poly(H, x, 49, a, 52, a + d * 4, 45, a, 54)
      if (k === 5)
        for (let j = 0; j < 5; j++) oval(a + d * j, 48 + (j % 2) * 2, 1, 1, j % 2 ? H : S)
      if (k === 6) poly(H, x - 4, 50, x, 54, x + 4, 50)
    }
  else
    for (const a of side || ![6, 7, 10, 12].includes(n - 32) ? [side ? 39 : 47] : [16, 48]) {
      const j = n - 32,
        y = 21
      if (j === 0) poly(11, a - 6, y, a - 2, y, a, y - 7, a + 2, y, a + 6, y, a, y + 5)
      if (j === 1) {
        for (const d of [-1, 1]) {
          oval(a + d * 3, y, 3, 3, W)
          oval(a, y + d * 3, 3, 3, W)
        }
        oval(a, y, 2, 2, G)
      }
      if (j === 2) {
        box(a - 5, y - 1, 10, 2, G)
        box(a - 1, y - 5, 2, 10, G)
      }
      if (j === 3 || j === 7 || j === 12)
        for (let l = 0; l < (j === 12 ? 3 : 2); l++)
          box(a - 4, y - 4 + l * 3, j === 3 ? 6 : 9, 2, j === 12 ? [11, G, 15][l] : j === 3 ? S : C)
      if (j === 4) poly(W, a - 2, y + 3, a, y - 9, a + 6, y - 11, a + 4, y - 3)
      if (j === 5)
        for (const d of [-1, 1]) {
          box(a + d * 3, y - 8, 2, 12, I)
          oval(a + d * 3, y - 9, 2, 2, G)
        }
      if (j === 6) {
        poly(C, a - 6, y - 5, a + 6, y + 5, a + 6, y - 5, a - 6, y + 5)
        oval(a, y, 2, 2, W)
      }
      if (j === 8) {
        poly(S, a, y - 7, a + 5, y, a, y + 6, a - 5, y)
        poly(W, a, y - 7, a, y + 1, a - 5, y)
        poly(I, a - 5, y, a, y + 2, a + 5, y, a, y + 6)
      }
      if (j === 9) {
        box(a - 5, y - 5, 10, 10, G)
        box(a - 2, y - 2, 4, 4, I)
      }
      if (j === 10) {
        box(a, y - 5, 1, 6, 15)
        oval(a - 2, y, 3, 3, 11)
        oval(a + 3, y + 2, 3, 3, 11)
      }
      if (j === 11) {
        oval(a, y, 5, 5, G)
        oval(a + 2, y - 1, 4, 4, H)
      }
      if (j === 13) poly(W, a - 7, y - 3, a + 7, y - 5, a, y + 5, a, y)
      if (j === 14) {
        oval(a, y, 6, 4, G)
        oval(a, y, 3, 3, I)
      }
      if (j === 15) {
        oval(a, y, 6, 6, I)
        box(a - 1, y - 5, 2, 10, W)
        poly(W, a - 5, y + 3, a, y - 2, a + 5, y + 3, a, y + 1)
      }
    }
}
