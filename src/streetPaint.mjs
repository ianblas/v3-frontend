// V2 coin and bus colors from txstreet/src/components/config.js.
// The rail and underside shades are specific to the v3 cardboard artwork.
export const coinColor = {
  eth: '#508de6',
  bch: '#0ac18e',
  btc: '#f7931a',
  ltc: '#337fee',
  xmr: '#ff7626',
  arb: '#238bd7',
  base: '#174aff',
}
export const busPaint = {
  eth: [0x6e9adc, 0xbcd6ff, 0x395f99],
  bch: [0x13af83, 0x8af2c8, 0x12684e],
  btc: [0xf2a445, 0xffd28a, 0xab611d],
  ltc: [0x5f9bd4, 0xafe1ff, 0x305f87],
  arb: [0x238bd7, 0xc3eaff, 0x17476d],
  base: [0x174aff, 0xd9edff, 0x162f89],
}

// Shared by the street tile, viewport edges and confirmed blocks.
export const pavement = {
  concrete: '#828d98',
  slab: '#7f8a95',
  joint: '#76818d',
  curb: '#aab6bf',
  edge: '#919fa9',
  gutter: '#35404c',
  asphalt: '#444e5b',
  lane: '#758e8c',
  reflector: '#9eb9b5',
}

// Mix the painted surfaces towards their luminance once, when the art is built.
// Leave sprites, project logos, data labels and interaction colors untouched.
export function streetPaint(rgb) {
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255
  const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const channel = (value) => Math.round(gray + (value - gray) * 0.85)
  return (channel(r) << 16) | (channel(g) << 8) | channel(b)
}

export function streetHex(hex) {
  return (
    '#' +
    streetPaint(parseInt(hex.slice(1), 16))
      .toString(16)
      .padStart(6, '0')
  )
}
