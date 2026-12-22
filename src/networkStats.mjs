import { linkedBlocks } from './recentBlocks.mjs'

export function median(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2
}

// Only count transactions in blocks whose start and end times we have.
export function observedStats(recent, cache) {
  const blocks = linkedBlocks(recent, cache, 12)
  const elapsed = blocks.length > 1 ? blocks[0].timestamp - blocks.at(-1).timestamp : 0
  const intervals = blocks.slice(1).map((b, i) => blocks[i].timestamp - b.timestamp)
  return {
    count: blocks.length,
    tps: elapsed > 0 ? blocks.slice(0, -1).reduce((n, b) => n + b.rows.length, 0) / elapsed : null,
    interval: intervals.every((t) => t > 0) ? median(intervals) : null,
    tx: median(blocks.map((b) => b.rows.length)),
    used: median(blocks.map((b) => b.used)),
  }
}

// Seed the first reading from the already requested processor chart, never
// from a stale height or a point copied into the local chart sampler.
export function seedThroughput(series, block, now) {
  const rate = series?.tps?.at(-1)
  const height = series?.height?.at(-1)
  const count = series?.tx?.at(-1)
  if (
    !rate ||
    rate.at !== height?.at ||
    rate.at !== count?.at ||
    height.n !== block.height ||
    count.n !== block.rows.length ||
    now - rate.at > 60000 ||
    !Number.isFinite(rate.n) ||
    rate.n < 0
  )
    return null
  return rate.n
}

export function pins(raw) {
  const defaults = { bar: ['tps', 'pending'], sign: [] }
  try {
    const saved = JSON.parse(raw)
    if (
      ['bar', 'sign'].every(
        (key) => Array.isArray(saved[key]) && saved[key].every((id) => typeof id === 'string'),
      )
    )
      return { bar: [...new Set(saved.bar)], sign: [...new Set(saved.sign)] }
  } catch {}
  return defaults
}

// Count IDs newly seen across consecutive polls, never the initial inventory
// or previously known IDs whose projection or metadata changed.
export function arrivals(previous, packet, chain, now) {
  const history = previous?.observations
  if (!history?.length || now - history.at(-1).at > 60000) return [{ at: now, n: 0 }]
  const added = new Set(chain === 'eth' ? (packet.pending ?? []).map((t) => t.id) : packet.ids)
  if (added.size)
    for (const id of previous.ids) {
      added.delete(id)
      if (!added.size) break
    }
  const rows = history.filter((sample) => sample.at >= now - 60000)
  rows.push({ at: now, n: added.size })
  return rows
}

export function pendingRate(samples, now) {
  if (!samples?.length || now - samples.at(-1).at > 60000) return null
  const start = samples.findIndex((s) => s.at >= now - 60000)
  if (start < 0 || now - samples[start].at < 5000) return null
  return (samples.slice(start + 1).reduce((n, s) => n + s.n, 0) * 1000) / (now - samples[start].at)
}

// One observation per minute, scoped by chain and provider. No transaction data.
export function poolHistory(raw, at, count) {
  let saved
  try {
    saved = JSON.parse(raw)
  } catch {}
  const minute = Math.floor(at / 60000)
  const valid = new Map()
  if (Array.isArray(saved))
    for (const point of saved) {
      if (
        Number.isSafeInteger(point?.minute) &&
        point.minute > minute - 1440 &&
        point.minute <= minute &&
        Number.isSafeInteger(point.count) &&
        point.count >= 0
      )
        valid.set(point.minute, point.count)
    }
  if (Number.isSafeInteger(count) && count >= 0) valid.set(minute, count)
  return [...valid].sort(([a], [b]) => a - b).map(([minute, count]) => ({ minute, count }))
}

// Simple native transfers, using the same rate shown in the chain picker.
export function transferUSD(chain, rate, price) {
  if (![rate, price].every((value) => Number.isFinite(value) && value > 0)) return null
  if (chain === 'eth') return ((rate * 21000) / 1e9) * price
  if (chain === 'bch' || chain === 'btc' || chain === 'ltc')
    return ((rate * (chain === 'bch' ? 226 : 140)) / 1e8) * price
  return null
}

const usdTransfer = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})
export function transferLabel(chain, rate, price) {
  const cost = transferUSD(chain, rate, price)
  return cost == null ? undefined : cost < 0.0001 ? '< $0.0001' : '≈ ' + usdTransfer.format(cost)
}
