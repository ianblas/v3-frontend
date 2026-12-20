// Only a current estimate. Preserve the exact native amount independently.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export function currentUSD(raw, chain, quote, now = Date.now()) {
  if (
    !quote ||
    !/^\d+$/.test(raw) ||
    !Number.isFinite(quote.current_price) ||
    quote.current_price <= 0
  )
    return ''
  const age = now - Date.parse(quote.last_updated)
  if (!Number.isFinite(age) || age < -60000 || age >= 900000) return ''
  const value = (Number(raw) / (chain === 'eth' ? 1e18 : 1e8)) * quote.current_price
  if (!Number.isFinite(value)) return ''
  return value > 0 && value < 0.01 ? '<$0.01' : usd.format(value)
}

// The head provides a count, not a consensus finality proof. Avoid claiming
// confirmation for a different hash at the same height.
export function confirmationCount(height, hash, head, headHash) {
  if (!Number.isSafeInteger(height) || !Number.isSafeInteger(head) || head < height) return 0
  if (height === head && hash && headHash && hash !== headHash) return 0
  return head - height + 1
}
export function executionBurn(baseGwei, used) {
  if (!Number.isFinite(baseGwei) || baseGwei < 0 || !Number.isSafeInteger(used) || used < 0) return
  const wei = Math.round(baseGwei * 1e9)
  if (Number.isSafeInteger(wei)) return String(BigInt(wei) * BigInt(used))
}
