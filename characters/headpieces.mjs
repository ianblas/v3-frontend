import { headwear } from './wardrobe.mjs'
// Keep the underlying sixteen haircuts. Each of the other 176 tickets
// gets a specific silhouette and detail instead of a uniform row of hats.
import { looks, style } from './collection.mjs'
const collections = [
  'knotted scarf|double bow|silk roll|twist wrap|satin bow|swept kerchief|lace wrap|checked scarf|side knot|winged ribbon|head sash|braided wrap|hair ribbon|drape|paisley|sailor knot',
  'pom knit|ear flaps|cat knit|slouch|watch cap|pompoms|cable knit|ski team|snowball|tassels|bear ears|stocking cap|fisher knit|tiny poms|rib knit|zigzag knit',
  'pit crew|backwards cap|trucker|checkered flag|winged cap|bike helmet|sun visor|propeller|champion|rally|flat bill|finish line|baseball|skate helmet|tennis visor|whirligig',
  'daisy|laurel|hibiscus|orchid|wildflowers|tulips|sunflower|lotus|daisy chain|olive branch|rose|blossoms|meadow|bluebells|marigold|water lily',
  'studio|cat phones|broadcast|ear warmers|boom mic|satellite|vinyl DJ|ear buds|mix desk|fox phones|air traffic|fluffy muffs|announcer|radio tower|turntable|in-ear',
  'outback|rain slicker|straw boater|alpine|wide brim|pork pie|sombrero|tricorn|western|rain cape|lifeguard|feather cap|safari|detective|woven hat|buccaneer',
  'flight goggles|speed visor|monoscope|aviator|swim mask|night vision|ski goggles|headlamp|wing goggles|sun shield|brass lens|leather pilot|snorkel|three lenses|snow goggles|spelunker',
  'chef toque|fried egg|mushroom|soda jerk|bread roll|berry cake|croissant|dumpling|pastry chef|egg and toast|spotted cap|diner|pretzel|layer cake|baguette|rice ball',
  'polka band|sweatband|rising sun|woven band|racing stripe|knot tails|buckle|lightning|star band|squash|sunset|braided band|double stripe|windswept|badge|speed streak',
  'folded paper hat|prize crown|crescent|rabbit ears|paper crane|tiny top hat|party cone|dragon horns|theater mask|lantern|winged helm|flying saucer|tiara|wizard hat|fanfare|windmill',
  'sprout|cactus|snail|ladybug|pine tree|frog|butterfly|raindrop|leaf umbrella|succulent|caterpillar|bumblebee|pine grove|pond pal|moth|rain cloud',
]
export const headNames = collections.flatMap((line) =>
  line.split('|').map((name, i) => looks[i].split(' · ')[0] + ' · ' + name),
)
export function headpiece(i, side, back, g) {
  const k = i % 16
  style(k, side, back, g)
  if (i < 16) return
  const { box: b, poly: p, oval: o } = g
  const group = i >> 4,
    j = k % 8,
    alt = k >= 8
  const x = side ? 23 : 32,
    m = side ? 21 : 32
  const hat = 8,
    trim = 4,
    ink = 7,
    hair = 1,
    paper = 6,
    gold = 12,
    leaf = 15,
    shine = 9
  const edge = alt ? trim : hat,
    fill = alt ? hat : trim
  const both = [-1, 1]
  const dot = (x, y, r, c) => o(x, y, r, r, c)
  function flower(a, y, r, c) {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      dot(a + dx * r, y + dy * r, r, c)
    dot(a, y, r * 0.9, gold)
  }
  function wing(a, d, y, c) {
    p(
      c,
      a,
      y,
      a + d * 12,
      y - 10,
      a + d * 10,
      y - 4,
      a + d * 6,
      y - 2,
      a + d * 10,
      y - 2,
      a + d * 6,
      y + 2,
      a,
      y + 4,
    )
  }
  function feather(a, y) {
    p(paper, a, y, a + 4, y - 10, a + 13, y - 15, a + 9, y - 7, a + 4, y - 6, a + 8, y - 6)
  }
  function band(y, h, c) {
    b(8, y, 48, h, c)
  }
  switch (group) {
    case 1: {
      const knot = side ? 47 : [46, 32, 23, 37, 48, 14, 42, 21][j]
      if ([0, 2, 3, 5, 7].includes(j)) {
        o(32, 13, 24, alt ? 9 : 12, edge)
        p(fill, 7, 16, 50, 5, 55, 11, 9, 21)
      } else band(13, 5, fill)
      if (j === 1 || j === 4) {
        for (const d of both) p(edge, knot, 12, knot + 14 * d, 2, knot + 11 * d, 21)
        dot(knot, 12, 5, fill)
        if (alt) for (const d of both) dot(knot + d * 8, 11, 2, paper)
      } else if (j === 2 || j === 3) {
        o(knot, 9, 13, 8, fill)
        o(knot + (alt ? 5 : -4), 9, 7, 5, edge)
        if (j === 3) o(knot + 9, 12, 8, 5, fill)
      } else if (j >= 6) {
        for (let a = 13; a < 55; a += 8) {
          if (j === 6) dot(a, 12, 4, edge)
          else b(a - 3, 14, 4, 5, paper)
        }
        if (alt) flower(49, 12, 3, fill)
      } else {
        const d = knot < 30 ? -1 : 1
        p(edge, knot, 11, knot + d * 14, 3, knot + d * 11, 13, knot + d * 15, 23, knot, 17)
        dot(knot, 13, alt ? 6 : 4, fill)
      }
      break
    }
    case 2: {
      const h = alt ? 6 : 3
      p(edge, 8, 16, 17, h, 43, j === 3 ? 8 : h, 56, 17)
      if (j === 3) p(edge, 17, h, 52, 5, 61, 17, 49, 14, 26, 18)
      band(13, 8, fill)
      if (j === 0 || j === 3)
        dot(j === 3 ? 58 : alt ? 40 : 29, j === 3 ? 16 : 6, alt ? 6 : 5, paper)
      if (j === 1 || j === 2 || j === 5)
        for (const d of both) {
          const a = 32 + 18 * d
          if (j === 1) {
            o(a + 4 * d, 24, 6, 12, edge)
            b(a + 4 * d - 1, 32, 2, alt ? 12 : 6, fill)
            dot(a + 4 * d, alt ? 44 : 38, 3, edge)
          }
          if (j === 2) {
            if (alt) dot(a, 8, 7, fill)
            else p(edge, a - 7, 14, a + 3 * d, 1, a + 7, 15)
          }
          if (j === 5) dot(a - 3 * d, 6, alt ? 4 : 6, fill)
        }
      if (j === 6 || j === 4) for (let h = 11; h < 55; h += j === 4 ? 6 : 9) b(h, 14, 2, 6, edge)
      if (j === 7) for (let h = 8; h < 50; h += 9) p(paper, h, 15, h + 4, 18, h + 9, 15, h + 4, 21)
      if (alt || j === 4) b(j === 4 ? 29 : 40, 15, 9, 4, paper)
      break
    }
    case 3: {
      if (j !== 6) o(32, 14, 23, alt ? 10 : 12, edge)
      band(13, j === 6 ? 7 : 5, fill)
      const reverse = back !== (j === 1)
      if (j !== 5) o(reverse ? 41 : 23, 19, j === 2 ? 22 : 20, j === 6 ? 4 : 2.5, edge)
      if (j === 7) {
        b(31, 3, 2, 6, ink)
        o(25, 4, 8, 2, paper)
        o(40, 4, 8, 2, fill)
        dot(32, 4, 3, gold)
      } else if (j === 4 && !alt) for (const d of both) wing(32 + d * 18, d, 15, paper)
      else if (j === 3) {
        for (let t = 0; t < 5; t++) b(21 + t * 5, 6 + (t % 2) * 4, 5, 4, paper)
      } else if (j === 5) {
        for (let t = 0; t < 3; t++) b(17 + t * 11, 7, 6, 3, ink)
        for (const d of both) o(32 + d * 23, 22, 4, 7, edge)
      } else if (j === 0 && !alt) b(25, 3, 6, 15, paper)
      else if (j === 2 || (alt && j === 0)) {
        b(x - 9, 6, 18, 9, paper)
        dot(x, 10, 3, fill)
      } else if (j !== 6) dot(x, 11, 4, gold)
      if (alt) band(15, 2, paper)
      break
    }
    case 4: {
      const a = side ? 46 : alt ? 16 : 47
      if (j === 1) {
        for (const d of both)
          for (let t = 0; t < 4; t++)
            p(
              alt ? leaf : gold,
              32 + d * (t * 6),
              9 + t * 3,
              32 + d * (7 + t * 6),
              2 + t * 3,
              32 + d * (6 + t * 6),
              11 + t * 3,
            )
      } else if (j === 7) {
        for (const d of both) p(fill, 32, 19, 32 + 19 * d, 7, 32 + 13 * d, 18)
        p(edge, 21, 17, 32, 1, 43, 17)
      } else if (j === 5) {
        for (const d of [-1, 0, 1]) {
          const cx = 32 + 14 * d,
            y = (d ? 8 : 4) + (alt ? 2 : 0)
          b(cx - 1, y + 4, 2, 10, leaf)
          p(edge, cx - 6, y - 1, cx, y + 3, cx + 5, y - 1, cx + 4, y + 7, cx - 4, y + 7)
        }
      } else if (j === 4 || (j === 0 && alt)) {
        for (let d = -2; d <= 2; d++) flower(32 + d * 11, 9 + d * d * 2, 3, d % 2 ? edge : paper)
      } else {
        p(leaf, a, 14, a - 13, 3, a - 10, 15, a, 18, a + 11, 10, a + 8, 6)
        flower(a, 12, j === 6 ? 6 : 4, j === 0 ? paper : j === 6 ? gold : edge)
        if (j === 3) flower(a + (a < 30 ? 10 : -10), 7, 3, fill)
        if (j === 6) dot(a, 12, 5, ink)
      }
      break
    }
    case 5: {
      if (j !== 7) {
        o(32, 15, 23, 13, ink)
        o(32, 18, 22, 12, hair)
      }
      if (j === 1) for (const d of both) p(fill, 32 + d * 12, 10, 32 + d * 22, 1, 32 + d * 22, 19)
      if (j === 2 || j === 5) {
        b(53, 6, 2, 18, ink)
        dot(54, 6, 4, edge)
      }
      for (const d of side ? [1] : both) {
        const a = 32 + d * 24
        if (j === 7) {
          dot(a, 34, 4, paper)
          b(a - 1, 36, 2, 9, alt ? fill : paper)
          continue
        }
        if (j === 3) {
          dot(a, 29, 8, edge)
          dot(a, 25, 5, fill)
          dot(a, 33, 5, fill)
          continue
        }
        o(a, 29, 7, j === 6 ? 7 : 11, ink)
        if (j === 4) b(a - 4, 21, 8, 16, edge)
        else dot(a, 29, j === 6 ? 3 : 5, edge)
        if (alt) dot(a, 29, 2, gold)
      }
      if (j === 2 || j === 4) {
        p(ink, 52, 33, 55, 34, 50, 45, 38, 48, 38, 46, 48, 42)
        o(38, 47, 4, 2, ink)
      }
      if (j === 5) {
        o(32, 8, 11, 6, edge)
        b(31, 1, 2, 7, ink)
      }
      break
    }
    case 6: {
      const top = j === 6 ? 1 : alt ? 5 : 3
      p(edge, 10, 18, 19, top, 44, top, 53, 18)
      b(12, 12, 40, 6, fill)
      if (j === 0 || j === 7) {
        p(edge, 2, 8, 15, 16, 50, 16, 62, 7, 55, 21, 10, 21)
        if (j === 7) p(fill, 20, 19, 32, 5, 44, 19)
        dot(m, 15, 3, gold)
      } else if (j === 1) {
        p(edge, 4, 24, 13, 10, 50, 10, 60, 24, 40, 20, 20, 20)
        if (alt) for (const d of both) b(30 + 24 * d, 20, 4, 17, edge)
      } else {
        if (j === 2 || j === 5) b(14, top, 36, 10, j === 2 ? gold : edge)
        o(32, 19, j === 5 ? 23 : 31, j === 6 ? 5 : 3, j === 2 || j === 6 ? gold : edge)
        if (j === 3 || (j === 5 && alt)) feather(44, 17)
        if (j === 6) for (let a = 9; a < 59; a += 7) dot(a, 19, 2, fill)
        if (j === 4) for (const d of both) dot(32 + 12 * d, 10, 2, gold)
      }
      break
    }
    case 7: {
      if (j === 3) o(32, 15, 23, 13, edge)
      band(10, 7, fill)
      if (j === 4 && alt) {
        b(57, 4, 4, 29, edge)
        b(51, 3, 11, 5, trim)
      }
      if (j === 3 && alt) for (const d of both) o(32 + d * 23, 22, 5, 9, fill)
      if (j === 0 && alt) for (const d of both) wing(32 + d * 18, d, 12, paper)
      if (back) break
      if (j === 2 || j === 7) {
        dot(x, 14, 11, j === 2 ? gold : ink)
        dot(x, 14, 8, j === 7 ? paper : shine)
        dot(x, 14, alt ? 5 : 3, edge)
      } else if (j === 1 || j === 4 || j === 6) {
        p(ink, x - 20, 6, x + 20, 6, x + 17, 22, x + 4, 22, x, 18, x - 4, 22, x - 17, 22)
        b(x - 16, 9, 32, j === 1 ? 6 : 9, j === 4 ? paper : shine)
        p(paper, x - 14, 17, x - 7, 9, x - 3, 9, x - 10, 17)
        if (j === 6 || alt) b(x - 2, 7, 4, 13, ink)
        if (j === 6) {
          p(12, x - 18, 7, x - 6, 7, x - 14, 18, x - 17, 18)
          if (alt) b(14, 3, 36, 3, edge)
        }
        if (j === 4 && !alt) {
          o(x, 20, 5, 5, edge)
          b(x - 2, 19, 4, 4, paper)
        }
      } else {
        for (const d of j === 5 && alt ? [-1, 0, 1] : both) {
          const a = x + d * (j === 5 && alt ? 12 : 10),
            r = j === 5 && alt ? 6 : 9
          dot(a, 13, r, ink)
          dot(a, 13, r - 2, j === 5 ? 15 : j === 3 ? gold : shine)
          b(a - 4, 9, 5, 2, paper)
        }
      }
      break
    }
    default:
      costume(group, k, { o, b, p, side, back, x, flower, dot, wing })
  }
}

function costume(group, k, { o, b, p, side, back, x, flower, dot, wing }) {
  const j = k % 8,
    alt = k >= 8,
    c = alt ? 4 : 8,
    d = alt ? 8 : 4
  const both = [-1, 1],
    a = side ? 43 : 32
  if (group === 8) {
    switch (j) {
      case 0:
        b(15, 10, 34, 10, 6)
        for (const u of both.concat(0)) o(32 + u * 14, 9 + Math.abs(u) * 2, alt ? 8 : 11, 8, 6)
        b(15, 17, 34, 4, c)
        if (alt) for (let i = 0; i < 5; i++) b(17 + i * 7, 16, 3, 5, 4)
        break
      case 1:
        if (alt) b(13, 6, 37, 14, 12)
        o(32, 15, 22, 6, 6)
        o(40, 12, 10, 7, 6)
        dot(30, 10, 8, 12)
        dot(28, 7, 2, 6)
        break
      case 2:
        o(32, 16, 28, 14, c)
        b(4, 16, 56, 6, d)
        for (let i = -1; i <= 1; i++) dot(32 + 16 * i, 7 + Math.abs(i) * 4, alt ? 5 : 3, 6)
        break
      case 3:
        p(6, 11, 20, 8, 4, 29, 10, 55, 3, 53, 19)
        b(11, 16, 42, 4, c)
        if (alt) for (let i = 0; i < 5; i++) b(14 + 8 * i, 11, 4, 5, 11)
        break
      case 4:
        if (alt) {
          for (const t of [23, 41]) {
            dot(t, 11, 10, 12)
            dot(t, 11, 5, 1)
          }
          p(12, 11, 17, 13, 13, 52, 19, 50, 23)
        } else {
          o(32, 12, 24, 10, 12)
          for (const t of [18, 28, 38]) p(6, t, 6, t + 4, 6, t + 8, 14)
        }
        break
      case 5:
        b(13, 10, 39, 10, 11)
        b(13, 13, 39, 3, 6)
        o(32, 10, 20, 4, 6)
        for (const t of alt ? [17, 32, 46] : [32]) {
          dot(t, 6, 4, 11)
          b(t, 1, 2, 4, 15)
        }
        break
      case 6:
        if (alt) {
          p(12, 5, 14, 52, 1, 56, 11, 8, 22)
          for (const t of [15, 26, 37]) p(6, t, 11, t + 4, 7, t + 6, 14)
        } else {
          p(12, 8, 4, 32, 16, 56, 4, 48, 20, 16, 20)
          for (const t of [-1, 0, 1]) o(32 + t * 10, 10, 7, 8, 12)
        }
        break
      case 7:
        p(6, 10, 17, 26, 2, 38, 2, 54, 17, 48, 21, 16, 21)
        if (alt) b(25, 12, 14, 9, 7)
        else for (let t = 0; t < 4; t++) p(12, 19 + 7 * t, 10, 24 + 6 * t, 7, 24 + 6 * t, 17)
    }
  } else if (group === 9) {
    const band = j === 3 ? 15 : 12
    b(8, band, 48, 8, c)
    if (j === 0 || j === 7) {
      for (let u = 12; u < 55; u += 8) {
        if (j === 0) {
          dot(u, 16, 2, 6)
          if (alt) b(u - 1, 12, 2, 8, 6)
        } else
          p(alt ? 6 : 12, u, 12, u + 6, 12, u + 2, 16, u + 6, 16, u - 1, 22, u + 1, 17, u - 2, 17)
      }
    }
    if (j === 1 || j === 4) {
      b(8, 14, 48, 2, 6)
      if (alt) b(8, 18, 48, 2, 6)
    }
    if (j === 2) {
      b(8, 11, 48, 10, 6)
      dot(x, 15, 7, 11)
      if (alt) b(8, 18, 48, 2, d)
    }
    if (j === 3) for (let u = 10; u < 52; u += 6) p(d, u, 16, u + 4, 16, u + 8, 23, u + 3, 23)
    if ([0, 2, 5].includes(j)) {
      p(c, 52, 18, 62, alt ? 2 : 7, 57, 20, 62, alt ? 35 : 28, 52, 23)
      dot(54, 17, 4, d)
    } else if (j === 4 || (j === 1 && alt)) {
      p(d, 12, 17, 3, 6, 7, 19, 2, 25, 14, 21)
    } else if (j === 6) {
      b(x - 7, 10, 14, 12, 12)
      b(x - 4, 13, 8, 6, alt ? 7 : d)
    }
    if (alt && j === 3) flower(48, 14, 4, 11)
  } else if (group === 10) {
    switch (k) {
      case 0:
        p(6, 6, 18, 32, 1, 58, 18)
        p(9, 32, 1, 36, 17, 53, 17)
        b(6, 16, 52, 5, 6)
        break
      case 1:
        p(12, 12, 20, 7, 3, 22, 12, 32, 1, 43, 12, 57, 3, 52, 20)
        b(11, 16, 42, 4, c)
        dot(x, 12, 4, 11)
        break
      case 2:
        b(10, 14, 44, 4, d)
        dot(a, 11, 11, 12)
        dot(a + 5, 8, 8, 1)
        dot(a + 12, 5, 2, 6)
        break
      case 3:
        for (const s of both) {
          o(32 + 14 * s, 11, 7, 11, 6)
          o(32 + 14 * s, 12, 3, 8, 11)
        }
        break
      case 4:
        p(6, 4, 3, 29, 13, 44, 2, 37, 16, 54, 8, 45, 20, 17, 20)
        p(9, 17, 20, 31, 10, 38, 20)
        p(6, 40, 17, 53, 2, 59, 7, 54, 6, 50, 16)
        break
      case 5:
        b(a - 10, 2, 20, 14, 7)
        b(a - 10, 11, 20, 4, c)
        o(a, 17, 16, 3, 7)
        break
      case 6:
        p(c, 17, 18, 35, 3, 48, 18)
        p(6, 21, 14, 41, 10, 45, 14)
        dot(35, 4, 4, 12)
        break
      case 7:
        for (const s of both) p(c, 32 + s * 8, 13, 32 + s * 26, 1, 32 + s * 23, 15, 32 + s * 13, 22)
        b(9, 15, 45, 5, d)
        break
      case 8:
        p(6, 37, 3, 48, 8, 60, 4, 57, 20, 46, 26, 36, 16)
        for (const u of [43, 54]) o(u, 14, 3, 2, 7)
        break
      case 9:
        o(32, 12, 12, 10, 11)
        b(24, 3, 16, 4, 7)
        b(24, 18, 16, 4, 7)
        b(30, 7, 4, 11, 12)
        break
      case 10:
        o(32, 16, 21, 13, 9)
        b(11, 16, 42, 5, 12)
        for (const s of both) wing(32 + 17 * s, s, 13, 6)
        break
      case 11:
        o(32, 11, 14, 9, 9)
        o(32, 14, 25, 6, 7)
        for (const u of [15, 26, 37, 48]) dot(u, 15, 2, 12)
        break
      case 12:
        for (const u of [-2, -1, 0, 1, 2]) {
          const y = 8 + Math.abs(u) * 3
          p(12, 32 + u * 8, y - 6, 37 + u * 8, 19, 27 + u * 8, 19)
          dot(32 + u * 8, y, 2, 9)
        }
        break
      case 13:
        p(c, 9, 19, 28, 1, 50, 4, 38, 8, 52, 19)
        o(32, 19, 29, 3, d)
        dot(29, 10, 3, 12)
        break
      case 14:
        for (let u = -3; u <= 3; u++)
          p(
            u % 2 ? d : c,
            28,
            18,
            30 + u * 8,
            1 + Math.abs(u) * 2,
            36 + u * 8,
            1 + Math.abs(u) * 3,
            36,
            18,
          )
        break
      case 15:
        b(10, 15, 44, 4, c)
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ])
          p(
            dx ? 11 : 6,
            42,
            13,
            42 + 12 * dx,
            13 + 12 * dy,
            42 + 11 * dx - 6 * dy,
            13 + 11 * dy + 6 * dx,
          )
        dot(42, 13, 3, 12)
    }
  } else {
    const m = alt ? 41 : 26
    switch (j) {
      case 0:
        b(m - 1, 5, 3, 11, 15)
        o(m - 6, 6, 8, 5, 15)
        o(m + 7, 5, alt ? 14 : 7, 4, 15)
        break
      case 1:
        o(m, 11, 6, 10, 15)
        o(m + 8, 12, 5, 5, 15)
        o(m - 7, 12, 4, 4, 15)
        if (alt) flower(m - 4, 8, 3, 11)
        else dot(m + 3, 4, 3, 11)
        break
      case 2:
        if (!alt) {
          dot(35, 10, 10, 12)
          dot(34, 10, 6, 11)
          o(30, 18, 18, 3, 15)
          dot(16, 13, 5, 15)
        } else for (let u = 0; u < 5; u++) dot(17 + 8 * u, 13 - (u % 2) * 4, 6, u % 2 ? 15 : 4)
        dot(15, 12, 2, 7)
        break
      case 3:
        o(m, 11, 13, 8, alt ? 12 : 11)
        dot(m - 11, 13, 6, 7)
        for (const t of [0, 7]) {
          if (alt) b(m + t - 2, 5, 3, 13, 7)
          else dot(m + t, 10, 2, 7)
        }
        if (alt) o(m + 2, 5, 7, 4, 6)
        break
      case 4:
        for (const u of alt ? [15, 32, 49] : [32]) {
          b(u - 2, 12, 4, 7, 13)
          p(15, u - 10, 16, u, 1, u + 10, 16)
        }
        break
      case 5:
        o(m, 14, 14, 7, 15)
        for (const u of [m - 8, m + 8]) {
          dot(u, 9, 6, 15)
          dot(u, 8, 4, 6)
          dot(u, 8, 2, 7)
        }
        if (alt) o(m - 9, 16, 14, 3, 4)
        break
      case 6:
        for (const s of both) {
          o(m + s * 8, 7, 7, 6, c)
          o(m + s * 6, 15, 5, 5, d)
          dot(m + s * 9, 7, 3, 6)
        }
        b(m - 2, 6, 4, 12, 7)
        break
      case 7:
        if (alt) {
          for (const t of [-1, 0, 1]) dot(32 + t * 10, 9 + 3 * Math.abs(t), 8, 6)
          for (const t of [19, 28, 37, 46]) o(t, 18, 2, 4, 9)
        } else {
          p(9, 25, 12, 32, 1, 39, 12)
          dot(32, 13, 7, 9)
          dot(29, 12, 2, 6)
        }
    }
  }
}

// The earlier brimmed hats shared almost every contour. Give their jobs
// recognizable shapes before any optional pins or glasses are painted.
export function workwear(cut, side, back, g) {
  const { box: b, oval: o, poly: p } = g,
    m = side ? 20 : 32
  switch (cut) {
    case 60:
      p(4, 5, 31, 9, 12, 22, 4, 42, 4, 55, 12, 59, 31, 54, 29, 50, 14, 41, 9, 23, 9, 14, 14, 10, 29)
      for (const x of [9, 55]) {
        o(x, 31, 8, 10, 6)
        o(x, 30, 6, 7, 8)
      }
      break
    case 76:
      o(32, 17, 25, 15, 8)
      for (const x of [8, 56]) o(x, 28, 6, 15, 8)
      for (const x of [10, 17, 24, 32, 40, 47, 54]) o(x, 19 + (x - 32) ** 2 / 85, 5, 5, 6)
      break
    case 90:
      o(32, 18, 23, 15, 8)
      b(8, 14, 48, 6, 7)
      for (const x of [11, 53]) o(x, 26, 5, 11, 8)
      if (!back)
        for (const x of side ? [m] : [21, 43]) {
          o(x, 16, 11, 8, 12)
          o(x, 16, 9, 6, 7)
          p(9, x - 7, 16, x - 3, 12, x + 4, 12, x - 2, 18)
        }
      break
    case 92:
      p(7, 4, 32, 7, 12, 18, 3, 46, 3, 57, 12, 60, 32, 55, 32, 52, 14, 44, 9, 20, 9, 12, 14, 9, 32)
      b(22, 3, 20, 5, 8)
      for (const x of [8, 56]) {
        b(x - 6, 21, 12, 20, 7)
        b(x - 4, 24, 8, 14, 8)
        b(x - 1, 26, 2, 10, 4)
      }
      break
    case 40:
      p(8, 5, 24, 15, 3, 49, 3, 59, 24, 43, 20, 22, 20)
      b(13, 13, 38, 4, 4)
      for (const x of [22, 42]) o(x, 10, 2, 2, 12)
      break
    case 41:
      p(6, 8, 5, 32, 9, 56, 5, 53, 21, 11, 21)
      b(10, 15, 44, 4, 7)
      o(m, 13, 4, 4, 12)
      break
    case 43:
      o(29, 12, 25, 11, 8)
      o(back ? 42 : 22, 21, 18, 3, 4)
      o(34, 3, 3, 2, 4)
      break
    case 56:
      p(8, 5, 18, 13, 13, 24, 2, 40, 2, 50, 14, 59, 18, 51, 21, 13, 21)
      b(12, 13, 40, 4, 7)
      o(m, 13, 4, 5, 12)
      break
    case 57:
      o(32, 14, 23, 12, 8)
      b(9, 16, 46, 5, 7)
      for (const x of [9, 55]) o(x, 22, 5, 10, 8)
      if (!back) for (const d of [-1, 1]) p(12, m + 2 * d, 10, m + 15 * d, 7, m + 7 * d, 14, m, 14)
      break
    case 59:
      p(8, 5, 18, 31, 4, 48, 7, 56, 18)
      p(4, 2, 23, 7, 17, 54, 17, 27, 21)
      break
    case 61:
      p(8, 4, 8, 16, 16, 20, 3, 32, 7, 45, 2, 49, 16, 61, 7, 54, 21, 11, 21)
      b(17, 13, 30, 4, 4)
      break
    case 72:
      o(32, 15, 21, 13, 12)
      p(12, 1, 25, 12, 9, 52, 9, 63, 25, 45, 20, 17, 20)
      b(10, 14, 44, 3, 8)
      break
    case 73:
      p(6, 6, 8, 30, 2, 58, 8, 52, 19, 12, 19)
      o(31, 19, 22, 4, 7)
      o(m, 12, 6, 6, 4)
      o(m, 12, 3, 3, 12)
      break
    case 75:
      o(32, 12, 23, 9, 6)
      b(10, 11, 44, 9, 6)
      b(10, 17, 44, 4, 4)
      for (const t of [21, 32, 43]) b(t, 6, 2, 9, 9)
      break
    case 77:
      o(32, 14, 17, 11, 12)
      o(32, 19, 31, 5, 12)
      b(13, 12, 38, 6, 8)
      o(48, 16, 6, 6, 11)
      o(48, 16, 3, 3, 6)
      break
    case 88:
      p(8, 7, 21, 16, 4, 49, 7, 56, 22)
      b(14, 13, 38, 5, 4)
      o(32, 21, 28, 2, 8)
      p(6, 45, 14, 48, 3, 57, 1, 50, 11)
      break
    case 91:
      p(8, 9, 20, 10, 5, 54, 5, 55, 20)
      b(7, 16, 49, 4, 4)
      o(m, 11, 4, 3, 12)
      break
    case 93:
      p(8, 11, 19, 15, 3, 31, 8, 49, 2, 53, 20)
      b(12, 13, 40, 5, 7)
      p(8, 1, 19, 61, 16, 57, 21, 4, 22)
      break
    default:
      headwear(cut, side, back, g)
  }
}
