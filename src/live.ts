import { relayBase } from './relayBase.mjs'
import { isRequestedBlock } from './search.mjs'
import type { Rider, Chain } from './features'
export type Transaction = Rider & {
  payment?: string
  transfers?: number
  operations?: number
  blobs?: number
  authorizations?: number
  activity?: string
  selector?: string
  amount: string
  paid?: string
  from?: string
  to?: string
  nonce?: number
  accountNonce?: number
  rounded?: boolean
  cap?: number
  priority?: number
  gas?: number
  estimatedGas?: number
  gasBasis?: string
  gasSamples?: number
  waitReason?: 'fee' | 'nonce' | 'limit'
  used?: number
  execution?: string
  parents?: string[]
  vsize?: number
  seen?: number
}
export type Block = {
  confirmedTPS?: number
  bytes?: number
  difficulty?: number
  id: string
  parent: string
  height: number
  timestamp: number
  used: number
  limit: number
  baseFee?: number
  producer: string
  rows: Transaction[]
}
export function unit(c: Chain) {
  if (c === 'bch') return 'sat/B'
  if (String(c) === 'xmr') return 'nXMR/B'
  return c === 'eth' ? 'gwei' : c === 'ltc' ? 'lit/vB' : 'sat/vB'
}
export function rate(value: number) {
  return Number(value.toPrecision(4)).toString()
}
export function short(id: string) {
  return id.length > 19 ? id.slice(0, 9) + '…' + id.slice(-7) : id
}
export function amount(raw: string, chain: Chain, showUnit = true) {
  const places = chain === 'eth' ? 18 : 8
  const digits = raw.padStart(places + 1, '0')
  return (
    (digits.slice(0, -places) + '.' + digits.slice(-places)).replace(/\.?0+$/, '') +
    (showUnit ? ' ' + chain.toUpperCase() : '')
  )
}
// An ETH delta may retire confirmed rows before the regular head poll.
// Let the block reader deliver that head while the old manifest still exists.
const headListeners = new Set<(hash: string) => void>()
export function onEthereumHead(listener: (hash: string) => void) {
  headListeners.add(listener)
  return () => headListeners.delete(listener)
}
const ethReaders = new Set<(hash: string) => Promise<void>>()
export async function syncPoolHead(hash: string) {
  if (!/^0x[0-9a-f]{64}$/.test(hash)) return
  await Promise.all(Array.from(ethReaders, (reader) => reader(hash)))
}

export function observe(chain: Chain, onBlock: (b: Block) => void, status: (msg: string) => void) {
  let id = '',
    timer: number,
    closed = false
  const controller = new AbortController()
  let running: Promise<void> | undefined
  function poll() {
    if (running) return running
    clearTimeout(timer)
    running = read().finally(() => {
      running = undefined
      if (!closed)
        timer = window.setTimeout(
          poll,
          chain === 'eth' ? 2200 : chain === 'bch' && !id ? 4500 : 12500,
        )
    })
    return running
  }
  async function sync(hash: string) {
    if (closed || id === hash) return
    if (running) await running
    if (!closed && id !== hash) await poll()
  }
  async function read() {
    try {
      const seed = chain === 'eth' && !id ? '?gasHistory=1' : ''
      const res = await fetch(relayBase + '/blocks/' + chain + seed, {
        headers: id ? { 'If-None-Match': '"' + id + '"' } : {},
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(chain === 'eth' ? 6500 : 32000),
        ]),
      })
      if (res.status === 404) {
        if (!closed) status(`This relay has no ${chain.toUpperCase()} block endpoint · retrying`)
        return
      }
      if (res.status !== 304) {
        if (!res.ok) throw Error()
        const b: Block = await res.json()
        if (
          !b.id ||
          !b.limit ||
          !Array.isArray(b.rows) ||
          new Set(b.rows.map((t) => t.id)).size !== b.rows.length
        )
          throw Error()
        if (!closed && b.id !== id) {
          id = b.id
          onBlock(b)
          if (chain === 'eth') headListeners.forEach((notify) => notify(id))
        }
      }
      if (!closed) status('')
    } catch {
      if (!closed) status(id ? 'Feed delayed · retrying' : 'Relay unavailable · retrying')
    }
  }
  if (chain === 'eth') ethReaders.add(sync)
  poll()
  return () => {
    closed = true
    ethReaders.delete(sync)
    controller.abort()
    clearTimeout(timer)
  }
}

export async function fetchBlock(chain: Chain, id: string, signal?: AbortSignal): Promise<Block> {
  const timeout = AbortSignal.timeout(30000)
  const r = await fetch(relayBase + '/blocks/' + chain + '/' + encodeURIComponent(id), {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!r.ok) throw Error('Block unavailable')
  const block = await r.json()
  if (!isRequestedBlock(chain, id, block)) throw Error('Unexpected block')
  return block
}
