// Pure demo clock. A rider keeps its identity while walking, boarding and leaving.
export function scenario(chain) {
  return Array.from({ length: 120 }, (_, i) => {
    const n = (i * 71 + (chain === 'eth' ? 13 : 37) + i * i * 11) % 997
    return {
      id: chain + '-' + String(i + 1).padStart(3, '0'),
      fee: 1 + (n % 89),
      size: 1 + (n % 5),
    }
  })
}
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const mix = (a, b, t) => a + (b - a) * clamp(t)
export function state(chain, time) {
  const period = chain === 'eth' ? 18 : 24
  const t = time + (chain === 'eth' ? 6 : 11)
  const block = Math.floor(t / period)
  const phase = t % period
  const capacity = 30
  const boarded = Math.min(capacity, Math.floor((phase / (period - 3)) * capacity))
  return {
    block,
    phase,
    period,
    capacity,
    boarded,
    first: block * capacity + boarded,
    height: (chain === 'eth' ? 21530200 : 884200) + block,
    depart: clamp((phase - period + 3) / 3),
  }
}
export function compatible(rows, chain) {
  return (
    Array.isArray(rows) &&
    rows.length === 120 &&
    scenario(chain).every(
      (r, i) =>
        rows[i]?.id === r.id &&
        Number.isSafeInteger(rows[i].fee) &&
        rows[i].fee > 0 &&
        rows[i].size >= 1 &&
        rows[i].size <= 5,
    )
  )
}
