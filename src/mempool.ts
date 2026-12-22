import { poolContinuity } from './poolContinuity.mjs'
import { snapshotPath } from './snapshotCache.mjs'
import { relayBase } from './relayBase.mjs'
import { poolSocket } from './processor'
import { poolRequest } from './mods/feeds.mjs'
import { remoteOptions, readBounded } from './mods/repository.mjs'
import type { Chain } from './features'
import { onEthereumHead, syncPoolHead, type Transaction, type Block } from './live'
import { reducePacket, unpackPool } from './poolSync.mjs'
import { bitcoinForecast, type bitcoinPlan } from './bitcoinPacking.mjs'
import { gasBuses, bitcoinBuses } from './projections.mjs'
export type Source = { id: string; name: string; pollMs: number; relay?: string; wire?: string }
export type Pool = {
  policy?: {
    chain: Chain
    rank: NonNullable<import('./mods/sdk').Hooks['rank']>
    prefs: import('./mods/sdk').Preferences
    name: string
  }
  chain?: Chain
  headId?: string
  nextBaseFee?: number
  waiting?: { fee: number; nonce: number; limit: number }
  detailed?: boolean
  plan?: ReturnType<typeof bitcoinPlan>
  delta?: { base: number; appended: number }
  observations?: { at: number; n: number }[]
  source?: string
  sourceName?: string
  at: number
  snapshotAt: number
  stream: boolean
  reconnecting?: boolean
  coverageLimit?: number
  checking?: number
  streamOnly?: boolean
  queued?: number
  ids: string[]
  rows: Transaction[]
  blocks: { nTx: number; blockVSize: number; medianFee: number }[]
}
export function observePool(
  chain: Chain,
  send: (p: Pool | null) => void,
  source?: Source,
  decode?: (packet: unknown) => unknown,
) {
  let previous: Pool | null = null,
    timer = 0
  const stop = new AbortController()
  let worker: Worker | undefined
  try {
    worker = new Worker(new URL('./pool.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = () => {
      worker?.terminate()
      worker = undefined
    }
  } catch {
    /* Restricted embeds can still use the local reducer. */
  }
  async function process(response: Response): Promise<Pool> {
    let buffer: ArrayBuffer
    if (source?.relay) {
      const raw = await readBounded(response, 12 * 1024 * 1024)
      buffer = new TextEncoder().encode(
        decode ? JSON.stringify(decode(JSON.parse(raw))) : raw,
      ).buffer
    } else buffer = await response.arrayBuffer()
    if (!worker)
      return reducePacket(
        previous,
        JSON.parse(new TextDecoder().decode(buffer)),
        chain,
        source,
        Date.now(),
      ).next
    const running = worker
    if (stop.signal.aborted) throw Error('Stopped')
    if (!worker) throw Error('Worker unavailable')
    const message = await new Promise<ReturnType<typeof reducePacket>['message'] | null>(
      (resolve, reject) => {
        running.onmessage = (e) => resolve(e.data)
        running.onerror = running.onmessageerror = () => {
          running.terminate()
          worker = undefined
          reject(Error('Worker unavailable'))
        }
        running.postMessage({ buffer, chain, source, cursor: previous?.at }, [buffer])
      },
    )
    if (!message) throw Error('Invalid pool')
    const next: Pool = unpackPool(previous, message)
    if (message.base) next.delta = { base: message.base, appended: message.pool.ids.length }
    return next
  }
  const socket =
    (chain === 'btc' && !source) ||
    (chain === 'eth' && source?.id === 'publicnode' && !source.relay)
      ? poolSocket(chain, stop.signal)
      : undefined
  let seed = snapshotPath(location.origin, relayBase, chain, source)
  let fetching = false
  const display = poolContinuity(chain, send)
  const unsubscribe = chain === 'eth' ? onEthereumHead(display.head) : undefined
  function resume() {
    clearTimeout(timer)
    if (!document.hidden && !fetching) void poll()
  }
  document.addEventListener('visibilitychange', resume)
  async function poll() {
    if (document.hidden || stop.signal.aborted) return
    fetching = true
    let fast = false
    try {
      const previousHead = previous?.headId
      let seeded = false
      if (seed) {
        const url = seed
        seed = undefined
        try {
          const cached = await fetch(url, {
            credentials: 'omit',
            signal: AbortSignal.any([stop.signal, AbortSignal.timeout(12000)]),
          })
          if (cached.ok && cached.headers.has('X-Snapshot-Cache')) {
            previous = await process(cached)
            seeded = true
          }
        } catch {
          // Unavailable edge or invalid snapshot: request a full live packet.
          previous = null
        }
        if (stop.signal.aborted) return
      }
      // Never display the cached seed until the relay has reconciled its cursor.
      const streamed = await socket?.(previous?.at ?? 0)
      fast = !!streamed && chain === 'eth'
      const response =
        streamed ??
        (await fetch(poolRequest(chain, source, previous?.at), {
          ...(source?.relay ? (remoteOptions as RequestInit) : {}),
          signal: AbortSignal.any([stop.signal, AbortSignal.timeout(27000)]),
        }))
      if (response.status === 304 && !previous) throw Error()
      if (response.status !== 304) {
        if (!response.ok) throw Error()
        previous = await process(response)
      }
      if (previous && (seeded || response.status !== 304)) {
        if (
          chain === 'eth' &&
          !source?.relay &&
          previous.headId &&
          previous.headId !== previousHead
        )
          await syncPoolHead(previous.headId)
        if (!stop.signal.aborted) display.accept(previous)
      }
    } catch {
      previous = null
      if (!stop.signal.aborted) display.lost()
    }
    fetching = false
    if (!stop.signal.aborted && !document.hidden)
      timer = window.setTimeout(
        poll,
        fast && previous
          ? 400
          : Math.max(
              source?.pollMs ?? (chain === 'bch' ? 10500 : chain === 'ltc' ? 15500 : 1100),
              previous ? 0 : 4500,
            ),
      )
  }
  poll()
  return () => {
    document.removeEventListener('visibilitychange', resume)
    unsubscribe?.()
    display.clear()
    stop.abort()
    worker?.terminate()
    clearTimeout(timer)
  }
}
export function forecast(c: Chain, p: Pool, b: Block, max?: number) {
  if (c === 'eth') return gasBuses(p.rows, b, max, p.policy)
  if (c === 'btc' || c === 'bch' || (c === 'ltc' && p.source === 'txcity'))
    return bitcoinForecast(p, max)
  return bitcoinBuses(p.blocks, max)
}
