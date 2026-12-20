// Silhouettes come first. Small identifying features use a second ink
// so they remain visible on a rare enamel finish.
function muzzle({ o, p, eyes, x, back, side }, y = 30, nose = 7) {
  if (back) return
  o(x, y + 10, 12, 8, 6)
  eyes(y, 7, side ? 26 : 32)
  o(x, y + 6, 5, 3.5, nose)
  p(7, x - 5, y + 12, x, y + 10, x + 5, y + 12, x, y + 13)
}
function ears({ o, p }, kind) {
  for (const d of [-1, 1]) {
    const a = 32 + d * 18
    if (kind === 'round') {
      o(a, 17, 11, 11, 1)
      o(a, 17, 7, 7, 11)
    } else {
      p(1, a - 9, 21, a + 7 * d, 4, a + 10, 24)
      p(11, a - 4, 20, a + 6 * d, 10, a + 6, 20)
    }
  }
}
function antlers({ p }, kind) {
  for (const d of [-1, 1]) {
    const x = (t) => 32 + t * d
    if (kind === 0)
      p(13, x(9), 22, x(12), 5, x(16), 12, x(20), 1, x(23), 11, x(30), 4, x(28), 17, x(16), 21)
    if (kind === 1)
      p(
        13,
        x(10),
        25,
        x(10),
        5,
        x(14),
        6,
        x(15),
        13,
        x(21),
        12,
        x(24),
        3,
        x(27),
        3,
        x(25),
        15,
        x(15),
        18,
        x(15),
        26,
      )
    if (kind === 2) p(7, x(12), 25, x(7), 15, x(12), 1, x(11), 13, x(18), 24)
  }
}
function bird({ p, eyes, x, side, back }, type) {
  eyes(26, 6, side ? 24 : 32)
  if (back) return
  if (type === 0) p(12, x - 6, 31, x + 6, 31, x, 39)
  if (type === 1) p(12, x - 11, 32, x + 8, 32, x + 3, 42, x - 8, 47, x - 5, 39)
  if (type === 2) {
    p(10, x - 9, 30, x + 7, 31, x + 10, 38, x - 6, 41)
    p(12, x - 4, 31, x + 4, 31, x + 2, 40, x - 5, 40)
  }
  if (type === 3) p(7, 2, 41, x - 3, 31, x + 8, 34)
}
function fins({ p, o }, type) {
  for (const d of [-1, 1]) {
    const a = 32 + d * 15
    if (type === 0) p(1, a, 28, a + d * 16, 21, a + d * 12, 43, a, 39)
    else if (type === 1) p(9, a, 33, a + d * 16, 9, a + d * 11, 31, a + d * 15, 38, a, 40)
    else o(a + d * 7, 41, 8, 5, 1)
  }
}
function sting({ o, x, back, v, side, eyes }) {
  if (!back) {
    eyes(29, 7, side ? 25 : 32)
    o(x, 41, 6, 4, 11)
    o(x, 41, 3, 2, 7)
  }
}
export const wildlife = {
  'Black cat'({ p, o, x, v, eyes, side, back }) {
    p(7, 10, 33, 11, 3, 28, 15, 38, 15, 55, 4, 53, 35)
    p(11, 14, 18, 14, 9, 21, 17)
    p(11, 44, 17, 52, 10, 50, 21)
    o(32, 31, 23, 19, 7)
    if (back) return
    const m = side ? 24 : 32
    eyes(27, 7, m)
    p(11, m - 4, 35, m + 4, 35, m, 39)
    for (const d of [-1, 1])
      for (const y of [35, 39]) p(9, 32 + 16 * d, y, 32 + 29 * d, y + v - 2, 32 + 16 * d, y + 1.4)
  },
  'Polar bear'({ p, b, o, x, eyes, back, side, v }) {
    for (const d of [-1, 1]) {
      o(32 + 17 * d, 14, 6, 7, 6)
      o(32 + 17 * d, 14, 4, 4, 9)
    }
    o(32, 27, 21, 22, 6)
    o(32, 37, 25, 14, 6)
    b(13, 46, 38, 5, [9, 1, 10, 8][v])
    if (back) return
    const m = side ? 24 : x
    eyes(24, 5, m, v, 9)
    o(m, 37, 11, 10, 9)
    o(m, 33, 7, 4, 7)
    b(m - 1, 34, 2, 7, 7)
    p(7, m - 5, 40, m, 41, m + 5, 40, m, 44)
  },
  'Red panda'(a) {
    const { p, o, x, eyes, side, back, v } = a
    for (const d of [-1, 1]) {
      const c = 32 + 19 * d
      p(6, c - 11, 18, c + 6 * d, 3, c + 10, 26)
      o(c, 17, 7, 7, 13)
    }
    o(32, 29, 23, 21, 1)
    for (const d of [-1, 1]) {
      const f = (n) => 32 + n * d
      p(6, f(13), 22, f(29), 29, f(24), 32, f(30), 36, f(10), 45, f(9), 35)
      if (!back) p(13, f(5), 30, f(15), 22, f(11), 41)
    }
    muzzle(a, 27)
  },
  Shiba(a) {
    const { p, o, b, back, x, v } = a
    p(1, 10, 26, 16, 2, 29, 14, 37, 14, 46, 2, 55, 29)
    o(32, 31, 23, 20, 1)
    b(16, 46, 32, 5, 10)
    if (back) return
    for (const d of [-1, 1]) {
      o(32 + d * 16, 37, 9, 8, 6)
      o(32 + d * 11, 20, 5, 2.5, 6)
    }
    muzzle(a, 29)
    if (v === 0 || v === 2) o(x, 44, 3, 4, 11)
  },
  Koala({ o, p, v, x, back, eyes, side }) {
    for (const d of [-1, 1]) {
      const c = 32 + 19 * d
      o(c, 20, 12, 13, 1)
      o(c, 20, 8, 9, 11)
    }
    o(32, 31, 21, 19, 1)
    if (back) return
    const m = side ? 23 : x
    eyes(26, 6, m, v, 10)
    o(m, 34, 6, 10, 7)
    o(m - 2, 30, 1.5, 2, 9)
    p(15, m + 2, 44, m + 17, 39, m + 14, 47, m + 9, 48)
  },
  Lynx(a) {
    const { o, p } = a
    for (const d of [-1, 1]) {
      const x = 32 + 22 * d
      p(7, x, 22, x + 5 * d, 1, x - 4 * d, 12)
    }
    ears(a)
    o(32, 30, 22, 20, 1)
    p(1, 4, 25, 60, 25, 54, 39, 60, 39, 41, 49, 22, 49, 4, 39, 10, 36)
    muzzle(a)
  },
  'Snow leopard'(a) {
    const { o, p } = a
    ears(a, 'round')
    o(32, 31, 23, 20, 1)
    for (const d of [-1, 1])
      for (let i = 0; i < 4; i++) o(32 + d * (i * 5 + 2), 16 + (i % 2) * 3, 2, 2, 13)
    muzzle(a, 30, 11)
  },
  Calico(a) {
    const { o, p, b, x, v, eyes, back } = a
    ears(a)
    o(32, 31, 23, 19, 6)
    o(19, 25, 11, 12, 12)
    p(13, 34, 13, 51, 6, 55, 26, 43, 33)
    muzzle(a, 30, 11)
    b(19, 48, 26, 4, 10)
    o(x, 50, 4, 4, 12)
  },
  Tiger(a) {
    const { o, p } = a
    ears(a, 'round')
    o(32, 30, 25, 21, 1)
    for (const d of [-1, 1])
      for (let i = 0; i < 3; i++)
        p(7, 32 + d * 23, 20 + 8 * i, 32 + d * 13, 25 + 8 * i, 32 + d * 25, 26 + 8 * i)
    p(7, 27, 10, 37, 10, 32, 23)
    muzzle(a)
  },
  'Fennec fox'(a) {
    const { o, p } = a
    for (const d of [-1, 1]) {
      const x = 32 + 18 * d
      p(1, x - 8, 31, x + 12 * d, 1, x + 12 * d, 22, x + 7 * d, 32)
      p(11, x, 24, x + 9 * d, 8, x + 5 * d, 27)
    }
    o(32, 34, 21, 17, 1)
    muzzle(a, 32)
  },
  Moose(a) {
    const { o, eyes, back, x } = a
    antlers(a, 0)
    o(32, 32, 17, 19, 1)
    eyes(27, 6)
    if (!back) {
      o(x, 41, 17, 11, 13)
      for (const d of [-6, 6]) o(x + d, 39, 3, 4, 7)
    }
  },
  Reindeer(a) {
    const { o, p, x, back } = a
    antlers(a, 1)
    o(32, 33, 20, 17, 1)
    for (const d of both) p(1, 32 + 15 * d, 21, 32 + 29 * d, 16, 32 + 23 * d, 27, 32 + 13 * d, 32)
    muzzle(a, 30, 10)
    if (!back) o(x - 1, 35, 2, 1, 6)
  },
  Gazelle(a) {
    const { o, p } = a
    antlers(a, 2)
    p(1, 5, 13, 32, 21, 59, 13, 45, 35, 32, 51, 16, 34)
    o(32, 32, 16, 18, 1)
    muzzle(a, 30)
  },
  Ibex(a) {
    const { o, p, ring } = a
    for (const d of both) ring(32 + d * 17, 20, 14, 13, 8, 12)
    o(32, 30, 18, 19, 1)
    p(6, 20, 40, 42, 40, 32, 52)
    muzzle(a)
  },
  'Forest spirit'(a) {
    const { p, o, x, lights, star, v } = a
    antlers(a, 1)
    p(15, 4, 15, 32, 22, 60, 15, 48, 42, 32, 51, 15, 43)
    o(32, 31, 20, 19, 1)
    p(6, 12, 20, 31, 27, 51, 20, 44, 40, 32, 47, 18, 40)
    lights(32, x, 7, 7)
    star(32, 20, 6)
  },
  Mouse(a) {
    const { o, x, eyes, back } = a
    for (const m of [15, 49]) {
      o(m, 18, 14, 14, 1)
      o(m, 18, 9, 9, 11)
    }
    o(32, 32, 19, 19, 1)
    muzzle(a, 30, 11)
  },
  Hamster(a) {
    const { o, b, x, back } = a
    ears(a, 'round')
    o(32, 31, 21, 19, 1)
    for (const m of [15, 49]) o(m, 38, 13, 12, 14)
    muzzle(a, 29, 11)
    if (!back) b(x - 3, 42, 6, 7, 6)
  },
  Otter(a) {
    const { o, p, back, star, x } = a
    o(32, 29, 23, 18, 1)
    for (const m of [11, 52]) o(m, 22, 6, 7, 1)
    muzzle(a, 26)
    p(12, 21, 43, 32, 39, 43, 43, 37, 51, 27, 51)
    star(32, 45, 4, 6)
  },
  'Bubble bath'(a) {
    const { p, o, b, eyes, smile, x, v } = a
    o(32, 30, 18, 19, 1)
    eyes(28, 6)
    smile(37, x)
    for (let j = 0; j < 7; j++) {
      const u = 8 + j * 8,
        y = 42 + 3 * (j % 2)
      o(u, y, 7, 7, 9)
      o(u - 1, y - 2, 5, 5, 6)
    }
    o(28, 11, 9, 7, 12)
    o(36, 7, 6, 6, 12)
    o(37, 6, 1, 1, 7)
    o(42, 9, 4, 2, 10)
    for (let j = 0; j <= v; j++) o(52 + (j % 2) * 6, 30 - j * 7, 3, 3, 6)
  },
  Hedgehog(a) {
    const { o, p } = a
    p(
      13,
      3,
      37,
      9,
      32,
      1,
      24,
      10,
      24,
      6,
      11,
      21,
      16,
      20,
      2,
      33,
      12,
      45,
      3,
      44,
      14,
      57,
      10,
      53,
      24,
      62,
      21,
      55,
      34,
      61,
      40,
      47,
      47,
      15,
      47,
    )
    o(32, 34, 20, 17, 1)
    muzzle(a, 32)
  },
  Walrus(a) {
    const { o, p, x, eyes, back } = a
    fins(a)
    o(32, 30, 23, 21, 1)
    eyes(24, 7)
    if (!back)
      for (const d of both) {
        const m = x + 8 * d
        p(6, m - 5, 33, m + 5, 33, m + 2 * d, 53)
        o(m, 34, 10, 6, 13)
      }
  },
  Narwhal(a) {
    const { o, p, v } = a
    fins(a)
    o(32, 34, 22, 17, 1)
    p(6, 23, 21, 9, 1, 34, 18)
    for (let k = 0; k < 3; k++)
      p(12, 13 + k * 4, 8 + k * 4, 16 + k * 4, 6 + k * 4, 15 + k * 4, 11 + k * 4)
    sting(a)
  },
  Seal(a) {
    const { o, p, x, back, v } = a
    fins(a)
    o(32, 30, 20, 20, 1)
    muzzle(a, 29)
    if (!back)
      for (const d of both)
        for (const h of [-3, 3]) p(13, x + 7 * d, 40, x + 21 * d, 40 + h, x + 7 * d, 42)
  },
  Hammerhead(a) {
    const { o, p, eyes, x, back } = a
    p(1, 18, 26, 32, 3, 38, 23, 54, 41, 38, 51, 24, 51, 9, 41)
    o(32, 25, 31, 11, 1)
    eyes(25, 7, 32, a.v, 22)
    if (!back) {
      o(x, 39, 9, 5, 7)
      p(6, x - 7, 36, x - 2, 36, x - 5, 41)
    }
  },
  Orca(a) {
    const { o, p, back, side, x, v, eyes } = a
    fins(a)
    p(7, 19, 20, 23, 3, 37, 18)
    o(32, 33, 24, 17, 7)
    o(32, 43, 16, 7, 6)
    if (!back) {
      o(16, 26, 8, 5, 1)
      o(48, 26, 8, 5, 1)
      eyes(31, 5)
    }
  },
  Chick(a) {
    const { o, p } = a
    o(32, 28, 20, 21, 12)
    p(12, 24, 12, 24, 1, 32, 8, 42, 3, 35, 17)
    bird(a, 0)
    p(6, 10, 33, 21, 41, 27, 37, 33, 44, 43, 36, 46, 43, 54, 33, 48, 49, 34, 52, 17, 49)
  },
  Parrot(a) {
    const { o, p, side, eyes } = a
    o(32, 30, 20, 21, 1)
    p(10, 11, 4, 28, 8, 43, 23, 18, 16)
    o(32, 29, 17, 11, 6)
    bird(a, 1)
    p(15, 45, 34, 60, 52, 47, 49, 41, 43)
  },
  Puffin(a) {
    const { o, p } = a
    o(32, 30, 21, 23, 7)
    for (const d of both) o(32 + 8 * d, 31, 11, 15, 6)
    bird(a, 2)
  },
  Cockatoo(a) {
    const { o, p } = a
    p(12, 17, 18, 7, 5, 26, 12, 21, 1, 39, 13, 40, 20)
    o(32, 32, 22, 19, 6)
    bird(a, 1)
  },
  Kingfisher(a) {
    const { o, p } = a
    o(34, 30, 20, 20, 1)
    p(1, 24, 15, 57, 5, 45, 15, 60, 13, 42, 22)
    o(35, 37, 13, 11, 12)
    bird(a, 3)
  },
  'Manta ray'(a) {
    const { o, p } = a
    p(1, 1, 5, 30, 21, 63, 5, 53, 40, 32, 52, 11, 40)
    o(32, 33, 17, 15, 9)
    sting(a)
  },
  Clownfish(a) {
    const { o, p, b, eyes, x, smile } = a
    p(10, 41, 30, 60, 12, 60, 47)
    o(27, 30, 24, 18, 12)
    b(33, 13, 6, 34, 6)
    p(10, 13, 18, 18, 7, 37, 11, 35, 17)
    eyes(28, 6, Math.min(23, x))
    smile(38, 21)
  },
  Pufferfish(a) {
    const { o, p } = a
    for (let j = 0; j < 14; j++) {
      const t = (j * Math.PI) / 7
      p(
        12,
        32 + 18 * Math.cos(t - 0.3),
        28 + 17 * Math.sin(t - 0.3),
        32 + 30 * Math.cos(t),
        28 + 26 * Math.sin(t),
        32 + 18 * Math.cos(t + 0.3),
        28 + 17 * Math.sin(t + 0.3),
      )
    }
    o(32, 29, 22, 20, 1)
    sting(a)
  },
  Anglerfish(a) {
    const { o, p, x, v, eyes, back } = a
    p(13, 32, 23, 37, 8, 30, 3, 12, 8, 18, 18, 16, 10, 30, 7, 33, 10, 27, 20)
    o(17, 15, 6, 6, 12)
    o(32, 35, 23, 17, 1)
    eyes(30, 6)
    if (!back) {
      o(x, 42, 13, 6, 7)
      for (let j = -2; j <= 2; j++) p(6, x + j * 4 - 2, 39, x + j * 4 + 2, 39, x + j * 4, 44)
    }
  },
  'Flying fish'(a) {
    fins(a, 1)
    a.o(32, 31, 18, 20, 1)
    sting(a)
  },
}
const both = [-1, 1]
Object.assign(wildlife, {
  Ladybug({ o, b, p, x, v, eyes, back }) {
    o(32, 30, 23, 21, 10)
    for (const d of both) {
      o(32 + d * 16, 9, 3, 3, 7)
      b(31 + d * 16, 9, 2, 10, 7)
      o(32 + d * 17, 35, 4, 4, 7)
    }
    o(32, 23, 18, 14, 7)
    b(31, 23, 2, 27, 7)
    eyes(23, 7)
    for (let j = 0; j < 2; j++) o(24 + j * 16, 43, 3, 3, 7)
  },
  'Stag beetle'({ p, o, x, lights }) {
    for (const d of both) p(7, 32 + 8 * d, 21, 32 + 20 * d, 1, 32 + 21 * d, 12, 32 + 12 * d, 25)
    o(32, 32, 19, 19, 1)
    o(32, 27, 19, 10, 7)
    lights(27, x, 7, 12)
    p(13, 29, 34, 35, 34, 32, 51)
  },
  Firefly({ o, b, p, x, eyes, star, v }) {
    for (const d of both) o(32 + d * 18, 25, 10, 20, 9)
    o(32, 40, 14, 12, 12)
    o(32, 42, 9, 6, 6)
    o(32, 23, 16, 15, 1)
    eyes(23, 6)
    star(54, 45, 6)
    star(10, 8, 4, 6)
  },
  Dragonfly({ o, p, v, b, eyes }) {
    for (const d of both) for (const t of [15, 33]) o(32 + d * 17, t, 14, 6, 9)
    o(32, 30, 7, 22, 1)
    for (let j = 0; j < 3; j++) b(27, 31 + j * 6, 10, 2, 13)
    eyes(17, 9, 32, v, 9)
  },
  Moth({ o, p, v, x, lights }) {
    for (const d of both) {
      p(1, 32, 23, 32 + d * 29, 3, 32 + d * 26, 33, 32 + d * 10, 40)
      o(32 + d * 15, 37, 10, 12, 14)
      o(32 + d * 19, 21, 6, 6, 13)
      o(32 + d * 19, 21, 3, 3, 12)
      p(13, 32, 28, 32 + d * 12, 4, 32 + d * 11, 15)
    }
    o(32, 33, 11, 16, 13)
    lights(29, 32, 5)
  },
  Gecko({ o, p, b, side, eyes, back, x, v }) {
    o(32, 34, 21, 13, 1)
    for (const d of both) o(32 + d * 14, 21, 10, 12, 1)
    eyes(21, 7, side ? 18 : 32, v, 14)
    if (!back) {
      b(x - 12, 36, 24, 2, 7)
      p(11, x, 38, x + 4, 38, x - 1, 50, x - 6, 52)
    }
  },
  Stegosaurus({ o, p, b, x, v, eyes }) {
    for (let j = 0; j < 5; j++) p(12, 9 + j * 8, 25, 16 + j * 9, 4 + (j % 2) * 7, 24 + j * 8, 27)
    o(34, 33, 24, 18, 1)
    o(20, 33, 17, 14, 1)
    eyes(31, 6, 20)
    for (const t of [41, 47, 53]) o(t, 34 - (t % 4), 2, 3, 14)
  },
  'Sea dragon'({ o, p, b, side, eyes, v, x }) {
    p(8, 30, 24, 29, 1, 35, 12, 46, 4, 45, 18, 60, 12, 50, 35)
    o(32, 25, 17, 16, 1)
    o(18, 32, 14, 6, 1)
    o(40, 40, 9, 12, 1)
    eyes(22, 6, side ? 25 : 30)
    o(10, 31, 2, 2, 7)
    for (let j = 0; j < 3; j++) b(32 + j, 37 + j * 5, 9, 3, 8)
  },
  Triceratops({ o, p, b, x, eyes, back }) {
    o(32, 27, 27, 23, 1)
    for (const d of both) p(6, 32 + d * 12, 25, 32 + d * 21, 1, 32 + d * 19, 21)
    o(32, 34, 19, 17, 14)
    eyes(31, 7)
    p(6, x - 5, 42, x, 32, x + 5, 42)
  },
  Chameleon({ o, p, b, side, v, eyes, x, ring }) {
    p(15, 5, 29, 31, 4, 40, 23)
    o(26, 32, 20, 16, 1)
    ring(48, 36, 14, 1, 10, 15)
    ring(48, 36, 6, 1, 3, 15)
    eyes(27, 8, side ? 19 : 25)
    p(11, 18, 37, 1, 40, 5, 42, 25, 38)
  },
})
