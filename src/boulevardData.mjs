import { laneEdge } from './streetLayout.mjs'
import { venues, doorway, uniqueCalls } from './venues.mjs'

// Preserve the same street coordinates for doors, the crowd, bus seats and
// boarders in both views. The new camera shows the stop closer to the top.
export function boulevardView(w, h, single) {
  // At 0.8x or larger, leave space for three full storefronts without
  // taking width from the queue. The taskbar must not change the column count.
  const wide = w >= 576
  const scale = Math.min(w / (wide ? 720 : 608), h / (single && w > h ? 557 : 605))
  const width = w / scale
  const right = laneEdge + (single ? Math.max(0, (width - (wide ? 720 : 640)) / 2) : 0)
  return { scale, right, left: right - width, top: 60 }
}

// BTC activity covers detailed rows. Bitcoin ID-only snapshots and
// Litecoin's aggregate estimates carry no evidence of a particular activity.
/** @param {import('./live').Block | null} [head] */
export function storefronts(
  chain,
  pool,
  head = null,
  shops = venues[chain],
  slot = (r) => doorway(chain, r),
) {
  const lastBlock = !!head && (!pool || (chain === 'btc' && !pool.rows.length))
  const rows = lastBlock ? head.rows : (pool?.rows ?? [])
  const available = lastBlock || (!!pool && (chain !== 'btc' || rows.length > 0))
  const counts = shops.map(() => 0)
  for (const r of chain === 'eth' ? uniqueCalls(rows) : rows) {
    const i = slot(r)
    if (i >= 0) counts[i]++
  }
  const total = lastBlock || chain === 'btc' ? rows.length : (pool?.ids.length ?? 0)
  let unit =
    {
      eth: 'pending',
      btc: pool?.detailed ? 'priced transactions' : 'projection 1',
      ltc: 'in pool',
    }[chain] ?? 'pending'
  if (lastBlock) unit = 'last block'
  else if (!pool) unit = 'No pool data'
  else if (!available) unit = 'No projection'
  return counts.map((n) => {
    const count = chain === 'ltc' ? total : n
    return {
      count: available ? count : null,
      share: available && total ? count / total : 0,
      unit,
    }
  })
}

// A portrait preview borrows the camera without changing the user's scroll
// target. Keep the entire marker clear of the top and bottom controls.
export function previewScroll(scroll, y, view, height, maxScroll) {
  if (y == null) return scroll
  const padding = Math.min(height / 3, 96 / view.scale)
  const position = y - view.top
  // Slide just far enough to frame moving passengers without snapping
  // between a centered view and the original view at the boundary.
  const goal = Math.max(position - height + padding, Math.min(scroll, position - padding))
  return Math.min(maxScroll, Math.max(0, goal))
}

// One lit pane for any observed activity, then fixed shares. A project's
// reading should not change when the shop next door changes tenants.
export function shopLevel(chain, item) {
  if (chain === 'ltc' || item.count == null) return null
  if (!item.count) return 0
  return item.share >= 0.15 ? 4 : item.share >= 0.05 ? 3 : item.share >= 0.01 ? 2 : 1
}

// Match the pane thresholds. Missing activity (including LTC) is neutral.
const sizes = [0.84, 0.88, 0.93, 0.97, 1]
export function shopSize(level) {
  return sizes[level] ?? 1
}

export function easeShopSize(size, target, elapsed, motion, held) {
  if (size == null) return target
  if (held) return size
  if (!motion || Math.abs(target - size) < 0.001) return target
  return size + (target - size) * (1 - Math.exp(-5 * Math.max(0, Math.min(0.1, elapsed))))
}

export function shopReading(chain, item, inventory, head) {
  const count = item.count
  if (chain === 'ltc') return 'Project activity unavailable'
  if (count == null) return item.unit
  const last = item.unit === 'last block'
  const total = last
    ? head?.rows.length
    : chain === 'btc'
      ? inventory?.rows.length
      : inventory?.ids.length
  if (!total) return 'No transactions observed'
  const source = last
    ? 'last block'
    : chain === 'btc'
      ? inventory?.detailed
        ? 'priced pending transactions'
        : 'first projected block'
      : 'observed pending pool'
  const pct =
    item.share > 0 && item.share < 0.0001 ? '<0.01%' : Number((item.share * 100).toFixed(2)) + '%'
  return (
    pct +
    ' · ' +
    count.toLocaleString('en-US') +
    ' of ' +
    total.toLocaleString('en-US') +
    ' · ' +
    source
  )
}

// Ties and thin observations shouldn't crown a winner by accident.
export function busiestShop(chain, items) {
  let leader = -1,
    high = 0
  items.forEach((item, i) => {
    if (shopLevel(chain, item) !== 4 || item.count < 3) return
    if (item.share > high) {
      leader = i
      high = item.share
    } else if (item.share === high) leader = -1
  })
  return leader
}

// Keep the lead clock with the street, independent of recycled shop art.
// A redraw or another snapshot with the same leader must not replay it.
export function marqueeClock() {
  let current,
    start = -Infinity
  return (id, now, motion) => {
    if (id !== current) {
      current = id
      start = id && motion ? now : -Infinity
    }
    if (!motion) start = -Infinity
    return now - start
  }
}
export function marqueeLight(age, index) {
  // Wait for the last pane to switch on. Each bulb peaks once.
  const distance = Math.abs(age - 0.45 - index * 0.064)
  return distance >= 0.145 ? 0 : (1 + Math.cos((Math.PI * distance) / 0.145)) / 2
}
