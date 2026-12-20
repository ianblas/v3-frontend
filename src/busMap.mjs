// Ordered treemap. Each split partitions a contiguous run of transactions.
// The first cell stays at the top left, the last at the bottom right.
export const ASPECT = 1.32

export function busMap(ids, rows, eth, price, measured = false, order = 'fee', ratio = ASPECT) {
  const cells = ids.map((id) => {
    const row = rows.get(id)
    const size = eth ? (measured ? row.used : (row.estimatedGas ?? row.gas)) : row.vsize
    return { id, size, rate: price(row), index: 0, level: 0, x: 0, y: 0, w: 0, h: 0 }
  })
  if (!cells.length) return []
  // Color is independent of layout. Keep projection order for equal rates.
  const fees = [...cells].sort((a, b) => b.rate - a.rate)
  let rank = 0
  for (let i = fees.length - 1; i >= 0; i--) {
    if (i < fees.length - 1 && fees[i].rate !== fees[i + 1].rate) rank = fees.length - 1 - i
    fees[i].level = rank / Math.max(fees.length - 1, 1)
  }
  const ordered = order === 'block' ? cells : fees
  const area = new Float64Array(ordered.length + 1)
  for (let i = 0; i < ordered.length; i++) {
    ordered[i].index = i
    area[i + 1] = area[i] + ordered[i].size
  }

  function pack(start, end, x, y, w, h) {
    const count = end - start
    if (count === 1) {
      const c = ordered[start]
      c.x = x / ratio
      c.y = y
      c.w = w / ratio
      c.h = h
      return
    }
    // Prefer horizontal bands at the top level, then split long edges.
    // Aim for whole rows of square tiles when many transactions are alike.
    const vertical = w > h && (count < 48 || w > 2 * h)
    const aspect = vertical ? w / h : h / w
    const strips = Math.max(2, Math.round(Math.sqrt(count * aspect)))
    const total = area[end] - area[start]
    const target = area[start] + total * (Math.floor(strips / 2) / strips)
    let lo = start + 1,
      hi = end - 1
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (area[mid] < target) lo = mid + 1
      else hi = mid
    }
    const at = lo > start + 1 && area[lo] - target > target - area[lo - 1] ? lo - 1 : lo
    const part = (area[at] - area[start]) / total
    if (vertical) {
      const d = w * part
      pack(start, at, x, y, d, h)
      pack(at, end, x + d, y, w - d, h)
    } else {
      const d = h * part
      pack(start, at, x, y, w, d)
      pack(at, end, x, y + d, w, h - d)
    }
  }
  pack(0, ordered.length, 0, 0, ratio, 1)
  return ordered
}

export function hitCell(cells, x, y) {
  return cells.find((c) => c.x <= x && c.y <= y && x < c.x + c.w && y < c.y + c.h)
}
export function zoomAt(view, z, x, y) {
  z = Math.max(1, Math.min(32, z))
  const offset = (origin, pointer) =>
    Math.min(0, Math.max(1 - z, pointer - ((pointer - origin) * z) / view.z))
  return { z, x: offset(view.x, x), y: offset(view.y, y) }
}

// Both the full explorer and narrow street cabins use the same fee scale.
const palettes = new Map()
export function mapPalette(eth, matrix) {
  const key = matrix ? 'matrix' : eth ? 'eth' : 'utxo'
  if (!palettes.has(key)) {
    const colors = matrix
      ? ['#0d5039', '#189f61', '#7bf7b2']
      : eth
        ? ['#644598', '#9c77e4', '#53d9cb']
        : ['#834235', '#ef8632', '#ffdc70']
    const ramp = Array.from({ length: 128 }, (_, i) => {
      const t = (i * 2) / 127
      const lo = Math.floor(t)
      const f = t - lo
      if (!f) return colors[lo]
      const channel = (j) => [1, 3, 5].map((k) => parseInt(colors[j].slice(k, k + 2), 16))
      const a = channel(lo),
        b = channel(lo + 1)
      return (
        '#' +
        a
          .map((v, k) =>
            Math.round(v * (1 - f) + b[k] * f)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      )
    })
    palettes.set(key, { colors, ramp })
  }
  return palettes.get(key)
}
