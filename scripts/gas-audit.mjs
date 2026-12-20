// Run against the local relay after several heads. Each target block is
// scored with earlier receipts only. This measures consumption, not inclusion.
import { gasModel } from '../src/gasEstimate.mjs'
import { linkedBlocks } from '../src/recentBlocks.mjs'

const response = await fetch('http://127.0.0.1:5183/blocks/eth?gasHistory=1', {
  signal: AbortSignal.timeout(30000),
})
if (!response.ok) throw Error('Relay returned ' + response.status)
const { gasHistory = [], ...head } = await response.json()
const chain = linkedBlocks([head, ...gasHistory], new Map(), 12)
let transactions = 0,
  priorError = 0,
  currentError = 0
for (let i = chain.length - 2; i >= 0; i--) {
  const predict = gasModel(chain.slice(i + 1))
  const last = chain[i + 1].rows.filter((t) => t.used && t.gas)
  const requested = last.reduce((sum, t) => sum + t.gas, 0)
  const ratio = requested ? last.reduce((sum, t) => sum + t.used, 0) / requested : 1
  for (const { gas, used, to, selector } of chain[i].rows) {
    if (!(used >= 21000 && used <= gas)) continue
    const old = Math.max(21000, Math.round(gas * ratio))
    const { estimatedGas } = predict({ gas, to, selector })
    transactions++
    priorError += Math.abs(old - used)
    currentError += Math.abs(estimatedGas - used)
  }
}
if (!transactions) console.log('Waiting for linked Ethereum blocks with receipts.')
else
  console.log({
    through: head.height,
    transactions,
    meanAbsoluteErrorGas: {
      previousBlockRatio: Math.round(priorError / transactions),
      receiptModel: Math.round(currentError / transactions),
    },
  })
