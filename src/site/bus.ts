import { paintPassenger, palettes, species, traits } from '../passengerV3.mjs'
import { guestExample } from '../../characters/examples.mjs'
import { painter } from '../arcadeArt'

// All artwork uses the same flat fills and character edition as the streets.
export function sheet(w: number, h: number, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const g = canvas.getContext('2d')!
  g.scale(scale, scale)
  return g
}
// A ticket is generated once for each character, independent of animation frames.
export function randomTicket() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
}
function rider(g: CanvasRenderingContext2D, ticket: string, x: number, y: number, size: number) {
  g.save()
  g.translate(x - size / 2, y - size / 2)
  g.scale(size / 64, size / 64)
  paintPassenger(g, ticket)
  g.restore()
}
export function coach() {
  const g = sheet(700, 800, 1.5)
  const { rect, oval, poly } = painter(g, 0)
  const ink = '#20283c',
    frame = '#34394a',
    yellow = '#ffb722',
    cream = '#fff0ce'
  // Mirror stems, roof and the two layers of the body.
  for (const x of [16, 625]) {
    rect(x, 290, 59, 144, ink, 16)
    rect(x + 3, 290, 53, 133, frame, 14)
    rect(x + 9, 307, 37, 98, '#46546a', 10)
    rect(x + 19, 275, 16, 29, ink, 6)
    rect(x === 16 ? 35 : 601, 275, 63, 14, ink, 6)
  }
  rect(91, 104, 518, 110, cream, 55)
  rect(55, 133, 590, 645, '#d98618', 68)
  rect(55, 126, 590, 618, yellow, 65)
  rect(69, 132, 562, 63, '#ffca44', 38)
  rect(65, 179, 570, 57, yellow, 25)
  rect(132, 153, 436, 91, '#db8a14', 21)
  rect(132, 148, 436, 88, ink, 20)
  const glyphs = [
    ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
    ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    ['00000', '00100', '11111', '00100', '00100', '00100', '00011'],
    ['00000', '00000', '10111', '11000', '10000', '10000', '10000'],
    ['00000', '00000', '01110', '10001', '11111', '10000', '01111'],
  ]
  ;[0, 1, 2, 3, 4, 5, 5, 3].forEach((glyph, i) =>
    glyphs[glyph].forEach((line, j) =>
      [...line].forEach((bit, k) => {
        if (bit === '1') oval(162 + 48 * i + 7 * k, 168 + 8 * j, 3, 3, cream)
      }),
    ),
  )
  // Staggered seats behind a single clipped windshield.
  rect(83, 261, 534, 330, '#f5a119', 39)
  rect(83, 254, 534, 330, ink, 39)
  g.save()
  g.beginPath()
  g.roundRect(96, 267, 508, 304, 29)
  g.clip()
  rect(96, 267, 508, 304, '#44556d')
  const driver = randomTicket()
  for (const [x, y, d] of [
    [152, 309, 124],
    [246, 316, 140],
    [346, 320, 140],
    [454, 316, 144],
    [549, 313, 132],
    [160, 403, 153],
    [276, 396, 160],
    [408, 397, 154],
    [539, 399, 166],
    [179, 490, 192],
    [521, 490, 192],
  ] as const)
    rider(g, randomTicket(), x, y, d)
  rider(g, driver, 346, 485, 209)
  oval(346, 595, 85, 51, ink)
  oval(346, 597, 70, 38, '#475069')
  const hands = '#' + palettes.skin[traits(driver).skin].toString(16).padStart(6, '0')
  for (const x of [283, 408]) oval(x, 558, 18, 15, hands)
  g.restore()
  rect(215, 615, 270, 83, '#e29319', 18)
  rect(215, 620, 270, 77, ink, 16)
  for (let n = 0; n < 3; n++) rect(239, 637 + n * 19, 222, 7, '#394256', 3)
  for (const x of [139, 561]) {
    oval(x, 662, 48, 48, '#d88d14')
    oval(x, 657, 46, 46, cream)
    oval(x, 654, 37, 37, '#fff7df')
  }
  rect(42, 713, 616, 71, '#dfc9a6', 19)
  rect(42, 712, 616, 59, cream, 18)
  // Choose one rare from the gallery when the coach is painted.
  const guest = guestExample(
    Math.floor(Math.random() * species.length),
    Math.floor(Math.random() * 4),
    Math.floor(Math.random() * 9),
    Math.floor(Math.random() * 256),
  )
  oval(350, 119, 48, 5, '#cf964f')
  rider(g, guest, 350, 63, 124)
  poly('#ed9831', 405, 39, 422, 4, 433, 11)
  poly('#ed9831', 417, 49, 451, 22, 458, 34)
  poly('#ed9831', 422, 61, 462, 50, 463, 61)
  return g.canvas
}
