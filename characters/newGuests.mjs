// Shared paper shapes keep each new guest readable at seat size.
export const newGuests = [
  ['Fox', 0xe97034],
  ['Panda', 0xf4efe5],
  ['Black cat', 0x39344b],
  ['Polar bear', 0xe0efff],
  ['Red panda', 0xcf532b],
  ['Bunny', 0xffd7dc],
  ['Shiba', 0xe9a450],
  ['Koala', 0x96a3ae],
  ['Frog', 0x63bd65],
  ['Owl', 0xa16c4c],
  ['Bee', 0xffc833],
  ['Duck', 0xffdc64],
  ['Shark', 0x488bb4],
  ['Octopus', 0xcd6294],
  ['Mushroom', 0xd6434c],
  ['Cactus', 0x51a46b],
  ['Arcade cabinet', 0x6e51ac],
  ['Pocket console', 0xc8c3b7],
  ['Cassette', 0x455469],
  ['Floppy disk', 0x46679e],
  ['Toaster', 0xbfcbd8],
  ['Space probe', 0x899bbe],
  ['Battery', 0x64ce93],
  ['Mailbox', 0x4270ba],
  ['Saturn', 0xe6af70],
  ['Comet', 0x7895e8],
  ['Sun', 0xf5a51b],
  ['Ghost', 0xdde6fa],
  ['Dumpling', 0xffe6c4],
  ['Boba tea', 0xcf9260],
  ['Disco ball', 0x9cc8d9],
].map(([name, color]) => [name, color, 0x242433, 0xffefd2])
export function drawNewGuest(i, side, back, { oval, box, poly }, variant) {
  const body = 1,
    trim = 4,
    white = 6,
    ink = 7,
    gold = 12,
    dark = 13,
    light = 14
  const x = side ? 24 : 32
  const eyes = (y, r = 7) => {
    if (back) return
    for (const a of side ? [x - 3] : [x - 10, x + 10]) {
      oval(a, y, r, r + 1, white)
      oval(a + (side ? -2 : variant === 1 ? 2 : -1), y + (variant === 2 ? -2 : 1), 2, 3, ink)
      if (variant === 3) box(a - r, y - r, r * 2, r - 1, trim)
    }
  }
  const mark = (a, y) => {
    if (variant === 1) poly(trim, a - 6, y - 3, a, y + 4, a + 6, y - 3, a, y)
    if (variant === 2)
      for (const d of [-1, 0, 1]) oval(a + d * 5, y + Math.abs(d) * 2, 1.7, 2, trim)
    if (variant === 3) poly(trim, a, y - 4, a + 4, y, a, y + 4, a - 4, y)
  }
  if (i < 8) {
    for (const d of [-1, 1]) {
      const a = 32 + d * 17
      if ([0, 2, 6].includes(i)) {
        poly(body, a - d * 12, 19, a + d * 8, 1, a + d * 9, 29)
        poly(light, a - d * 4, 16, a + d * 5, 7, a + d * 5, 21)
      } else {
        oval(a, i === 5 ? 15 : 18, i === 5 ? 7 : 12, i === 5 ? 15 : 12, i === 1 ? dark : body)
        oval(a, 16, 5, i === 5 ? 11 : 6, i === 7 ? white : trim)
      }
    }
    oval(32, 32, 24, 21, body)
    mark(x, 18)
    if (back) return
    if (i === 1 || i === 4)
      for (const a of side ? [21] : [22, 42]) oval(a, 32, 10, 11, i === 1 ? dark : light)
    if (i === 0 || i === 6) poly(light, 9, 32, 32, 42, 55, 32, 48, 46, 32, 52, 16, 46)
    eyes(32)
    oval(x, 44, 9, 6, light)
    oval(x, 42, 4, i === 7 ? 7 : 2.6, ink)
    if (i === 2 || i === 5)
      for (const d of [-1, 1]) for (const y of [42, 45]) box(x + d * 12 - 5, y, 10, 1, ink)
    return
  }
  if (i < 16) {
    if (i === 8) for (const a of [19, 45]) oval(a, 18, 11, 12, body)
    if (i === 9) for (const a of [11, 42]) poly(body, a, 4, a + 11, 15, a, 27)
    if (i === 10) for (const a of [11, 53]) oval(a, 24, 10, 13, white)
    if (i === 12) poly(body, 22, 18, 42, 0, 42, 20)
    if (i === 13) for (let a = 12; a <= 52; a += 8) oval(a, 46, 5, 8, body)
    if (i === 15)
      for (const a of [7, 57]) {
        oval(a, 30, 5, 12, body)
        box(a - 3, 35, 7, 6, body)
      }
    oval(32, 31, 23, 21, i === 14 ? light : body)
    if (i === 10) for (const y of [15, 41]) box(15, y, 34, 5, dark)
    if (i === 12) oval(32, 40, 19, 12, light)
    if (i === 14) {
      oval(32, 18, 29, 15, body)
      for (const a of [14, 31, 49]) oval(a, 15, 5, 6, white)
    }
    if (i === 15) for (const a of [20, 32, 44]) box(a, 14, 2, 33, trim)
    mark(x, i === 8 ? 34 : 21)
    eyes(i === 8 ? 22 : i === 14 ? 38 : 32)
    if (back) return
    if (i === 9) poly(gold, x - 4, 40, x + 4, 40, x, 48)
    if (i === 11) oval(x, 42, 13, 5, gold)
    if (i === 13) {
      oval(x, 44, 5, 5, light)
      oval(x, 44, 2, 2, ink)
    }
    if (i === 8 || i === 12) poly(ink, x - 10, 40, x, 44, x + 10, 40, x + 6, 45, x - 6, 45)
    if (i === 12) for (const a of [-5, 3]) poly(white, x + a, 42, x + a + 3, 42, x + a + 2, 46)
    return
  }
  if (i < 24) {
    if (i === 20) {
      box(17, 6, 27, 16, gold)
      oval(30, 8, 14, 6, light)
    }
    if (i === 21) {
      box(1, 23, 62, 16, trim)
      box(31, 3, 2, 16, ink)
      oval(32, 5, 4, 4, gold)
    }
    if (i === 22) box(23, 4, 18, 7, dark)
    box(10, 11, 44, 42, dark)
    box(10, 10, side ? 29 : 41, 40, body)
    if (i === 16) {
      box(7, 6, 49, 11, trim)
      box(11, 8, 41, 5, white)
    }
    if (i === 19) {
      box(19, 10, 22, 12, light)
      box(31, 10, 6, 9, dark)
    }
    if (i === 23) {
      box(15, 16, 30, 5, ink)
      box(48, 3, 3, 24, gold)
      box(50, 3, 10, 8, trim)
    }
    if (i === 18) {
      box(12, 17, 36, 21, light)
      for (const a of [20, 39]) oval(a, 28, 8, 8, dark)
    }
    if (i === 17 || i === 16) {
      box(13, 18, side ? 22 : 34, 20, ink)
      box(17, 41, 9, 3, dark)
      oval(40, 43, 3, 3, trim)
    }
    if (i === 22)
      for (let k = 0; k < 4; k++) box(14, 15 + 8 * k, 32, 6, k <= variant ? dark : light)
    mark(side ? 26 : 31, 45)
    eyes(i === 19 ? 32 : 28, 5)
    return
  }
  if (i === 26)
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6
      poly(
        gold,
        32 + 17 * Math.cos(a - 0.23),
        28 + 17 * Math.sin(a - 0.23),
        32 + 30 * Math.cos(a),
        28 + 27 * Math.sin(a),
        32 + 17 * Math.cos(a + 0.23),
        28 + 17 * Math.sin(a + 0.23),
      )
    }
  if (i === 25) poly(gold, 12, 34, 54, 1, 48, 14, 63, 7, 50, 40)
  if (i === 27) for (let a = 15; a <= 51; a += 9) oval(a, 41, 6, 10, body)
  if (i === 29) {
    poly(body, 13, 13, 51, 13, 46, 52, 18, 52)
    box(38, 1, 5, 13, trim)
    box(11, 10, 42, 6, white)
    for (const a of [22, 29, 37, 42]) oval(a, 45 - (a % 4), 3, 3, ink)
  } else oval(32, 30, 22, i === 28 ? 18 : 21, body)
  if (i === 28) for (let k = -2; k <= 2; k++) oval(32 + k * 6, 16 + Math.abs(k) * 2, 5, 7, light)
  if (i === 30)
    for (let k = -2; k <= 2; k++)
      for (let j = -2; j <= 2; j++)
        if (j * j + k * k < 7)
          box(29 + 7 * j, 27 + 7 * k, 6, 6, [white, trim, light][(6 + j + k + variant) % 3])
  mark(x, 20)
  eyes(32)
  if (i === 24) poly(gold, 1, 46, 60, 28, 63, 31, 4, 50)
  if (i === 27 && !back) oval(x, 45, 3, 4, ink)
}
