import { score } from './mods/policy.mjs'
import { tipAt } from './insights.mjs'

// Rates are in gwei per gas or sat/lit per vB. A cap alone is not a bid.
export function priority(row, base) {
  if (!row) return 0
  const value = base == null ? row.fee : tipAt(row, base)
  return Number.isFinite(value) ? Math.max(0, value) : 0
}
/** @param {import('./mempool').Pool['policy']} [policy] */
export function byPriority(base, policy) {
  // Underpriced transactions all have zero payable tip. Put the closest
  // bids first instead of letting a hash decide who waits near the door.
  return (a, b) => {
    if (base != null) {
      const blocked = Number(!!a.waitReason) - Number(!!b.waitReason)
      if (blocked) return blocked
      const delta = policy
        ? score(policy, b, tipAt(b, base), base) - score(policy, a, tipAt(a, base), base)
        : tipAt(b, base) - tipAt(a, base)
      if (delta) return delta
    }
    if (policy && base == null)
      return (
        score(policy, b, priority(b, base), base) - score(policy, a, priority(a, base), base) ||
        a.id.localeCompare(b.id)
      )
    return priority(b, base) - priority(a, base) || a.id.localeCompare(b.id)
  }
}
// Saturate smoothly so both low-fee periods and large bids remain legible.
// The ID controls gait and path variation, never velocity or size.
export function pace(row, base) {
  const ratio = Math.sqrt(priority(row, base) / (row?.gas != null ? 0.1 : 4))
  return ratio / (1 + ratio)
}
// Only pending ETH has a pool-relative scale. Count equal estimates together.
// Run once per forecast, never in the animation loop. Keep raw relay rows intact.
export function ethereumRiders(rows, population = rows) {
  const counts = new Map()
  let n = 0
  for (const row of population) {
    const gas = row.estimatedGas ?? row.gas
    if (!(gas > 0 && Number.isFinite(gas))) continue
    counts.set(gas, (counts.get(gas) ?? 0) + 1)
    n++
  }
  if (!counts.size) return rows
  const limits = [...counts.keys()].sort((a, b) => a - b)
  let i = 0,
    below = 0
  while (below + counts.get(limits[i]) <= (n - 1) / 2) {
    below += counts.get(limits[i++])
  }
  const median =
    below + counts.get(limits[i]) === n / 2 ? (limits[i] + limits[i + 1]) / 2 : limits[i]

  // Limit the influence of common gas caps. Mid-ranks compress crowded
  // groups around normal while the log ratio keeps near-equal limits close.
  // Small pools do not yet have enough samples for a reliable percentile.
  below = 0
  const scales = new Map()
  const rankWeight = Math.min(n / 32, 1)
  for (const gas of limits) {
    const count = counts.get(gas)
    const rank = (2 * below + count - n) / n
    const ratio = Math.tanh(Math.log2(gas / median) / 3)
    const relative = rank * Math.pow(Math.abs(ratio), 0.25)
    const delta = ratio + rankWeight * (relative - ratio)
    scales.set(gas, 0.8 + delta * (delta < 0 ? 0.23 : 0.36))
    below += count
  }
  return rows.map((row) => ({ ...row, streetScale: scales.get(row.estimatedGas ?? row.gas) }))
}

export function transactionScale(row) {
  if (row?.streetScale != null) return row.streetScale
  if (!row) return 0.84
  const eth = (row.used || row.gas) > 0
  const amount = eth ? row.used || row.estimatedGas || row.gas : row.vsize
  if (!(amount > 0)) return 0.57 + 0.087 * Math.min(5, Math.max(1, row.size || 3))
  const relative = Math.log2(1 + amount / (eth ? 21000 : 110))
  return 0.45 + (0.97 * relative) / (relative + 2.7)
}
