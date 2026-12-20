import { tipAt } from './insights.mjs'
import { median, transferLabel } from './networkStats.mjs'

// Cache by immutable projection or block, never by height. A new snapshot
// can reprice a forecast and a reorg can replace a confirmed block.
const typicalRates = new WeakMap()
export function blockRate(chain, block, live) {
  if (typicalRates.has(block)) return typicalRates.get(block)
  let value = null
  if (block.rows) {
    const txs = chain === 'eth' ? block.rows : block.rows.slice(1)
    value = median(txs.map((t) => t.fee).filter(Number.isFinite))
  } else if (Number.isFinite(block.median)) {
    value = block.median
  } else if (block.ids?.length && block.ids.length === block.count) {
    // Only the last visible ETH projection can straddle the drawing limit.
    // Build the full lookup lazily, once for this forecast, on hover.
    let rows = live.seats.rows
    if (block.ids.some((id) => !rows.has(id))) {
      const wanted = new Set(block.ids)
      rows = new Map()
      for (const row of live.inventory.rows) if (wanted.has(row.id)) rows.set(row.id, row)
    }
    const rates = block.ids.map((id) => {
      const r = rows.get(id)
      if (!r) return NaN
      return block.base == null ? r.fee : block.base + tipAt(r, block.base)
    })
    if (rates.every(Number.isFinite)) value = median(rates)
  }
  typicalRates.set(block, value)
  return value
}

function blockTitle(confirmed, height) {
  return (confirmed ? 'Confirmed' : 'Pending') + ' · #' + height.toLocaleString('en-US')
}

export function blockTooltip(chain, price, target) {
  const { block, live, index, signal } = target
  const first = !block && index === 0
  const height = block ? block.height : live.block.height + index + 1
  const forecast = !block && chain === 'eth' && live.projections?.[index]
  if (forecast && forecast.count === 0 && Number.isFinite(forecast.base))
    return (
      blockTitle(false, height) +
      '\nNo eligible transactions · ' +
      Number(forecast.base.toPrecision(4)) +
      ' gwei base fee'
    )
  const fee = first
    ? signal
    : transferLabel(chain, blockRate(chain, block ?? live.projections[index], live), price)
  return (
    blockTitle(!!block, height) +
    '\n' +
    (fee ? (first ? 'Transfer ' : 'Transfer at median rate ') + fee : 'Fee —')
  )
}

export function transactionTooltip(chain, row, height, confirmed, name, rate, coinbase) {
  const eth = chain === 'eth'
  const id = row.id
  const title = [coinbase ? 'Coinbase' : name, blockTitle(confirmed, height)]
    .filter(Boolean)
    .join(' · ')
  const details = [id.length > 15 ? id.slice(0, 6) + '…' + id.slice(-5) : id]
  if (!coinbase && Number.isFinite(rate) && (eth || row.vsize))
    details.push(
      Number(rate.toPrecision(3)) + ' ' + (eth ? 'gwei' : chain === 'btc' ? 'sat/vB' : 'lit/vB'),
    )
  const size = eth ? row.used || row.estimatedGas || row.gas : row.vsize
  if (size > 0)
    details.push(
      size.toLocaleString('en-US') +
        (eth ? (row.used ? ' gas used' : row.estimatedGas ? ' est. gas' : ' gas limit') : ' vB'),
    )
  return title + '\n' + details.join(' · ')
}
