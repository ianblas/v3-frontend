// Twenty paper constructions, each with five distinct costumes.
const families = [
  'Lynx|Snow leopard|Calico|Tiger|Sand cat',
  'Moose|Reindeer|Gazelle|Ibex|Forest spirit',
  'Mouse|Hamster|Otter|Chinchilla|Dormouse',
  'Walrus|Narwhal|Seal|Beluga|Orca',
  'Chick|Parrot|Puffin|Cockatoo|Kingfisher',
  'Manta ray|Clownfish|Pufferfish|Anglerfish|Flying fish',
  'Ladybug|Stag beetle|Firefly|Dragonfly|Moth',
  'Gecko|Stegosaurus|Sea dragon|Triceratops|Chameleon',
  'Ramen|Matcha bowl|Sundae|Rice bowl|Popcorn',
  'Melon|Peach|Orange|Strawberry|Pineapple',
  'Lemon soda|Milk carton|Hot cocoa|Espresso|Slush',
  'Walkie talkie|Pocket radio|Synth|Bass amp|Boombox',
  'Polaroid camera|Projector|Camcorder|Security cam|Telescope',
  'Keycap|Hardware wallet|Pager|Retro terminal|Calculator',
  'Steam train|Yellow cab|Trolley|Ice cream truck|Submarine',
  'Lighthouse|Clock tower|Castle|Rocket|Grain silo',
  'Volcano|Ice peak|Sand dune|Crystal peak|Ether shard',
  'Rain cloud|Thunderhead|Snow cloud|Sun shower|Stardust',
  'Vinyl record|Compass|Coin|Pocket watch|Magic eight ball',
  'Tulip|Sunflower|Bonsai|Lotus|Venus flytrap',
]
const pigments = [
  [0xc59165, 0xe5eff1, 0xffedcc, 0xed8b33, 0xe9ba76],
  [0xa56a46, 0xc98951, 0xeec088, 0x9b8278, 0x5eb497],
  [0x9593af, 0xf8ba72, 0x9d684f, 0x9eabb8, 0xb99782],
  [0xb6826e, 0x7bbfd8, 0xb1bdce, 0xe6f2ff, 0x333949],
  [0xffdb57, 0xe75644, 0x303954, 0xf3efde, 0x198ba1],
  [0x4972aa, 0xff8833, 0xe49e36, 0x454174, 0x65bcc4],
  [0xe45345, 0x655078, 0x6cac76, 0x43bbae, 0xd08baa],
  [0x83bc55, 0x4d9b73, 0x37b3a6, 0xb77756, 0x9dcb59],
  [0xe45448, 0x9dc992, 0xefa7bb, 0x497ebe, 0xf04848],
  [0x67b461, 0xffac96, 0xf69234, 0xe74b52, 0xf2c647],
  [0xf8ce52, 0xe2efe6, 0xb74c3e, 0x8b5144, 0x4ca2ce],
  [0x565c63, 0xe09046, 0x6663ab, 0x414051, 0xb1bac4],
  [0xe8dac6, 0xb1bec1, 0x383e56, 0xe7e5e2, 0x406088],
  [0xef7870, 0x555066, 0x388483, 0xd8cbac, 0x6d7f96],
  [0x3e5a78, 0xffc439, 0xe35241, 0xffc7d5, 0xeeb938],
  [0xeb5551, 0xb78253, 0x899bb1, 0xeee7d1, 0x94aeac],
  [0x96554a, 0x83cce9, 0xedb967, 0xab79c9, 0x778ae3],
  [0x98bdd7, 0x626381, 0xe3efff, 0x97c7dc, 0xb992ef],
  [0x353246, 0x98846a, 0xeeaf3a, 0xb6ac98, 0x272535],
  [0xff7563, 0xf0c430, 0x549067, 0xe890b1, 0x8dc64d],
]
export const visitors = families.flatMap((s, i) =>
  s.split('|').map((name, j) => [name, pigments[i][j], 0x343249, 0xffefd0]),
)
export function visitor(i, side, back, { oval: o, box: b, poly: p }, v) {
  const f = Math.floor(i / 5),
    k = i % 5,
    x = side ? 25 : 32,
    B = 1,
    D = 13,
    A = 14,
    G = 12,
    T = 4,
    W = 6,
    I = 7,
    L = 15,
    S = 9
  const pair = (fn) => {
    for (const d of [-1, 1]) fn(d, 32 + 18 * d)
  }
  let y = 33
  switch (f) {
    case 0:
    case 1:
    case 2:
    case 3:
    case 4:
      pair((d, a) => {
        if (f === 0) {
          p(B, a - 8 * d, 19, a + 6 * d, 3, a + 8 * d, 28)
          p(11, a, 17, a + 5 * d, 9, a + 6 * d, 21)
        }
        if (f === 1) {
          p(D, a - 5 * d, 19, a + d * (7 - k), 1, a + 6 * d, 20)
          if (k < 2 || k === 4) b(a - 6, 8, 14, 4, D)
        }
        if (f === 2) {
          o(a, 16, 9, 9, B)
          o(a, 16, 6, 6, 11)
        }
        if (f === 3) o(a + 3 * d, 43, 9, 5, B)
        if (f === 4) p(B, a, 24, a + 11 * d, 45, a, 48)
      })
      o(32, 31, 25, 22, B)
      if (f === 3 && k === 1) p(A, 28, 16, 32, 0, 36, 16)
      if (f === 4)
        for (let j = 0; j <= k; j++)
          p(k === 3 ? G : B, 23 + j * 4, 14, 26 + j * 4, 2 + j, 31 + j * 4, 14)
      if (back) break
      if (f === 0 && k !== 4)
        pair((d, a) => {
          for (let j = 0; j < k + 1; j++)
            p(D, a + 4 * d, 22 + j * 5, a - 4 * d, 25 + j * 5, a + 4 * d, 25 + j * 5)
        })
      if (f === 4) p(k === 1 ? I : G, x - 7, 39, x + 7, 39, x + 2, 49, x - 6, 44)
      else {
        o(x, 44, 12, 7, A)
        o(x, 41, 4, 3, k === 1 ? 11 : I)
        if (f === 3 && k === 0)
          for (const d of [-1, 1]) p(W, x + d * 4, 43, x + d * 6, 52, x + d * 9, 43)
        if (f === 1 && k === 1) o(x, 41, 5, 5, 11)
        if (f === 2) pair((d, a) => b(a - 6, 43, 12, 1, D))
      }
      break
    case 5:
    case 6:
    case 7:
      pair((d, a) => {
        if (f === 5) p(B, a, 23, a + 13 * d, 15 + k * 4, a + 11 * d, 44, a, 38)
        if (f === 6) {
          o(a, 27, 10, 7 + k * 2, k === 0 ? B : 9)
          o(a, 28, 4, 4, D)
          p(D, 32 + 6 * d, 17, a, 3, a, 9)
          o(a, 6, k + 2, 3, G)
        }
        if (f === 7) p(L, a, 23, a + 10 * d, 9 + k * 4, a + 8 * d, 40, a, 44)
      })
      if (f === 5 && k === 3) {
        b(31, 4, 3, 12, D)
        o(32, 6, 5, 5, G)
      }
      if (f === 7 || k === 2)
        for (let j = -2; j <= 2; j++)
          p(f === 7 ? T : G, 26 + j * 8, 20, 32 + j * 8, 2 + Math.abs(j) * 3, 37 + j * 8, 20)
      o(32, 31, 21, 22, B)
      if (k === 1) b(27, 11, 10, 40, A)
      if (!back) {
        o(x, 45, 9, 4, f === 7 ? L : A)
        o(x, 45, 4, 2, D)
      }
      break
    case 8:
    case 9:
    case 10:
      if (f === 9) {
        o(32, 31, 24, 22, B)
        o(39, 9, 10, 5, L)
        b(30, 2, 3, 11, D)
        if (k === 4) for (let j = -1; j <= 1; j++) p(L, 26, 14, 32 + j * 14, 1, 39, 14)
        if (k === 0 || k === 3)
          pair((d, a) => {
            for (let j = 0; j < 4; j++) o(a, 21 + j * 7, 2, 3, k === 0 ? L : G)
          })
      } else if (f === 8) {
        b(39, 2, 3, 21, D)
        b(45, 4, 3, 21, D)
        for (let j = -2; j <= 2; j++) o(32 + j * 8, 16 + Math.abs(j) * 2, 8, 9, [G, L, 11, W, A][k])
        if (k === 2) o(32, 6, 5, 5, 11)
        p(B, 5, 19, 59, 19, 47, 51, 17, 51)
        b(5, 18, 54, 5, A)
        b(16, 48, 32, 4, D)
      } else {
        if (k >= 2) {
          o(50, 32, 12, 12, B)
          o(50, 32, 8, 8, D)
        }
        b(12, 16, 38, 36, B)
        b(10, 14, 42, 5, A)
        b(12, 47, 38, 4, A)
        if (k === 1) p(B, 12, 14, 21, 3, 41, 3, 50, 14)
        else if (k === 2 || k === 3) {
          for (let j = 0; j < 3; j++) o(21 + j * 10, 10, 4, 5, W)
        } else p(T, 35, 14, 43, 0, 47, 0, 39, 14)
      }
      break
    case 11:
    case 12:
    case 13:
    case 14:
      if (f === 11 || f === 12) {
        b(13, 4, 5, 17, D)
        b(24, 7, 21, 8, B)
      }
      if (f === 14) {
        b(12, 10, 40, 37, B)
        pair((d, a) => o(a, 49, 6, 5, I))
        b(27, 5, 10, 6, k === 1 ? G : A)
      }
      if (f === 13 && k === 0) p(B, 6, 46, 14, 8, 50, 8, 58, 46)
      b(7, 15, 50, 36, B)
      b(10, 20, 44, 23, D)
      if (f === 12) {
        o(50, 21, 4, 4, 11)
        b(8, 44, 12 + k * 6, 4, A)
      }
      if (f === 11 || f === 13)
        for (let j = 0; j < k + 2; j++) b(12 + j * 7, 45, 5, 3, j % 2 ? G : L)
      if (f === 14) {
        pair((d, a) => o(a, 46, 3, 3, G))
        if (k === 4) b(30, 0, 4, 14, I)
      }
      if (back) b(13, 24, 38, 15, B)
      break
    case 15:
    case 16:
      p(B, 5, 51, 20, 15, 44, 15, 59, 51)
      if (f === 15) {
        b(16, 15, 32, 37, B)
        b(12, 15, 40, 5, D)
        if (k === 2) for (let j = 0; j < 4; j++) b(12 + j * 11, 8, 7, 10, B)
        else p(k === 3 ? 11 : B, 11, 15, 32, 1, 53, 15)
        if (k === 1) o(32, 32, 17, 17, A)
      } else {
        p(k === 0 ? 11 : A, 12, 28, 32, 2, 52, 28, 35, 22, 28, 27)
        if (k >= 3) p(9, 32, 2, 50, 29, 32, 48)
      }
      y = 36
      break
    case 17:
      if (k === 3) o(44, 16, 13, 13, G)
      for (let j = -1; j <= 1; j++) {
        o(32 + j * 16, 23 + 9 * Math.abs(j), 15, 16, B)
        o(32 + j * 14, 48, 3, 5, k === 2 ? W : 9)
      }
      if (k === 1) p(G, 29, 39, 39, 39, 32, 46, 38, 46, 29, 56)
      y = 30
      break
    case 18:
      o(32, 29, 26, 25, B)
      o(32, 29, 22, 21, k === 0 ? I : A)
      o(32, 29, 18, 17, B)
      if (k === 1 || k === 3) p(I, 30, 29, 32, 11, 35, 29, 45, 36)
      if (k === 4) {
        o(32, 16, 6, 6, W)
        o(32, 14, 2, 2, I)
        o(32, 18, 2, 2, I)
      }
      break
    case 19:
      p(T, 10, 34, 54, 34, 47, 52, 17, 52)
      b(8, 32, 48, 5, T)
      for (let j = -2; j <= 2; j++) o(32 + j * 9, 13 + j * j * 3, 9, 12, B)
      o(32, 26, 18, 14, k === 1 ? D : B)
      y = 26
      break
  }
  // Give each machine a recognizable silhouette, even at cabin scale.
  if (f === 11) {
    if (k === 0) {
      b(12, 0, 4, 18, I)
      b(5, 25, 4, 12, T)
    }
    if (k === 1) {
      p(D, 43, 16, 59, 1, 60, 3, 47, 16)
      b(13, 9, 10, 6, G)
    }
    if (k === 2) for (let j = 0; j < 9; j++) b(10 + j * 5, 41, 4, j % 2 ? 8 : 5, W)
    if (k === 3) {
      b(5, 14, 4, 37, I)
      b(55, 14, 4, 37, I)
      b(15, 6, 33, 4, D)
    }
    if (k === 4) {
      b(11, 3, 42, 4, D)
      b(50, 6, 3, 10, D)
      pair((d, a) => {
        o(a, 38, 8, 8, I)
        o(a, 38, 5, 5, 9)
      })
    }
  }
  if (f === 12) {
    if (k === 0) {
      b(17, 6, 30, 10, D)
      b(20, 8, 13, 6, W)
      for (let j = 0; j < 4; j++) b(37 + j * 3, 8, 3, 8, [11, G, L, 9][j])
    }
    if (k === 1)
      pair((d, a) => {
        o(a, 11, 10, 10, D)
        o(a, 11, 5, 5, A)
      })
    if (k === 2) {
      p(D, 8, 23, 1, 16, 1, 46, 8, 40)
      b(18, 7, 24, 5, I)
    }
    if (k === 3) {
      p(9, 2, 23, 10, 11, 53, 11, 59, 23)
      b(24, 1, 16, 11, I)
    }
    if (k === 4) {
      b(3, 20, 6, 26, D)
      b(55, 26, 7, 13, A)
      p(9, 9, 14, 55, 21, 9, 20)
    }
  }
  if (f === 13) {
    if (k === 0) {
      p(A, 6, 18, 13, 8, 51, 8, 58, 18)
      b(17, 44, 30, 3, A)
    }
    if (k === 1) {
      p(9, 5, 12, 53, 4, 56, 13, 9, 22)
      o(12, 17, 4, 4, I)
    }
    if (k === 2) {
      b(3, 19, 7, 25, I)
      b(44, 9, 8, 7, G)
    }
    if (k === 3) {
      b(12, 8, 40, 8, B)
      b(3, 48, 58, 4, D)
      b(11, 48, 42, 2, L)
    }
    if (k === 4)
      for (let j = 0; j < 6; j++) {
        b(12 + j * 7, 42, 5, 4, A)
        b(12 + j * 7, 47, 5, 4, j === 5 ? 11 : D)
      }
  }
  if (f === 14) {
    if (k === 0) {
      b(17, 1, 10, 16, I)
      b(14, 1, 16, 4, I)
      b(35, 6, 11, 8, G)
      p(D, 10, 50, 16, 43, 48, 43, 54, 50)
    }
    if (k === 1) {
      b(22, 5, 20, 8, G)
      for (let j = 0; j < 10; j++) b(12 + j * 4, 41 + (j % 2) * 4, 4, 4, I)
    }
    if (k === 2) {
      p(D, 15, 11, 31, 1, 49, 11, 45, 11, 31, 5, 20, 11)
      b(8, 15, 48, 4, A)
      b(16, 46, 32, 2, A)
    }
    if (k === 3) {
      o(33, 8, 7, 7, 11)
      p(G, 26, 10, 40, 10, 33, 19)
      for (let j = 0; j < 7; j++) b(7 + j * 7, 16, 7, 6, j % 2 ? 11 : W)
    }
    if (k === 4) {
      b(29, 1, 14, 5, D)
      pair((d, a) => o(a + d * 6, 33, 7, 12, G))
    }
  }
  if (f === 15) {
    if (k === 0) {
      b(17, 21, 30, 5, G)
      b(16, 42, 32, 6, W)
    }
    if (k === 1) {
      o(32, 13, 9, 9, A)
      b(31, 6, 2, 8, I)
      b(31, 13, 6, 2, I)
    }
    if (k === 2)
      pair((d, a) => {
        b(a - 5, 14, 10, 34, 9)
        b(a - 6, 9, 12, 7, D)
      })
    if (k === 3) pair((d, a) => p(11, a, 27, a + 11 * d, 51, a, 46))
    if (k === 4) {
      b(39, 5, 6, 14, D)
      b(14, 18, 36, 4, 9)
      b(14, 43, 36, 4, 9)
    }
  }
  if (f === 16) {
    if (k === 0) {
      o(29, 5, 5, 5, D)
      o(36, 8, 5, 5, 9)
      b(23, 14, 18, 4, 11)
    }
    if (k === 1) pair((d, a) => p(W, a - 12, 46, a, 19, a + 11, 46))
    if (k === 2) {
      o(46, 14, 10, 10, G)
      o(30, 45, 24, 7, B)
    }
    if (k === 3) pair((d, a) => p(T, a, 10, a + 9 * d, 36, a, 50, a - 6 * d, 29))
    if (k === 4) {
      p(B, 1, 31, 32, 1, 63, 31, 32, 45)
      p(D, 1, 34, 32, 48, 63, 34, 32, 53)
      p(9, 1, 31, 32, 1, 32, 45)
    }
  }
  if (f === 17) {
    if (k === 0) pair((d, a) => p(9, a, 43, a - 4, 54, a + 3, 54))
    if (k === 2)
      for (let j = 0; j < 3; j++) {
        b(11 + j * 17, 46, 10, 2, W)
        b(15 + j * 17, 42, 2, 10, W)
      }
    if (k === 4)
      for (let j = 0; j < 3; j++) {
        b(12 + j * 16, 9, 8, 2, G)
        b(15 + j * 16, 6, 2, 8, G)
      }
  }
  if (f === 18) {
    if (k === 0) {
      o(32, 27, 10, 10, 11)
      b(48, 6, 3, 25, S)
    }
    if (k === 2) for (let j = 0; j < 4; j++) b(19 + j * 7, 13, 3, 6, G)
    if (k === 3) {
      o(32, 5, 5, 5, D)
      b(25, 7, 14, 4, G)
    }
  }
  if (f === 19) {
    if (k === 0) for (const a of [20, 32, 44]) p(B, a - 7, 19, a, 1, a + 7, 19)
    if (k === 1) for (let j = -2; j <= 2; j++) o(32 + j * 8, 9 + 3 * j * j, 5, 8, G)
    if (k === 2) {
      b(28, 1, 6, 18, D)
      o(26, 6, 18, 6, L)
    }
    if (k === 3) pair((d, a) => p(W, a - 7 * d, 28, a + 10 * d, 6, a + 6 * d, 29))
    if (k === 4) {
      o(32, 14, 20, 9, D)
      for (let j = 0; j < 5; j++) p(W, 18 + 6 * j, 10, 23 + 6 * j, 10, 21 + 6 * j, 18)
    }
  }
  if (back) return
  for (const a of side ? [x - 2] : [x - 8, x + 8]) {
    o(a, y, 7, 7, W)
    o(a + (side ? -2 : v === 1 ? 2 : -1), y + (v === 2 ? -2 : 1), 2, 3, I)
    if (v === 3) b(a - 7, y - 6, 14, 5, D)
  }
  if (v === 1) p(T, x - 5, y - 13, x, y - 10, x + 5, y - 13, x, y - 7)
  if (v === 2) for (const d of [-1, 0, 1]) o(x + d * 5, y - 11, 2, 2, G)
  if (v === 3) p(T, x, y - 16, x + 4, y - 12, x, y - 8, x - 4, y - 12)
}
