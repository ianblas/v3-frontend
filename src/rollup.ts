import { relayBase } from './relayBase.mjs'
import type { Rollup } from './features'
import type { Block } from './live'

export const stops = [
  {
    tag: 'latest',
    title: 'Sequenced',
    info: 'Latest block reported by the L2 sequencer. Its data may still be waiting for Ethereum.',
    ms: 1600,
  },
  {
    tag: 'safe',
    title: 'Ethereum safe',
    info: 'The L2 node can derive this block from Ethereum data it considers safe. A reorganization is still possible.',
    ms: 12500,
  },
  {
    tag: 'finalized',
    title: 'Ethereum finalized',
    info: 'The node derives this L2 block from finalized Ethereum data. This does not mean a bridge withdrawal is ready.',
    ms: 30500,
  },
] as const

export type Reading = { block: Block | null; error: boolean }
export function observeCheckpoints(chain: Rollup, send: (index: number, r: Reading) => void) {
  const stop = new AbortController()
  const timers: number[] = []
  const last: Block[] = []
  const busy = new Set<number>()
  async function poll(i: number) {
    if (document.hidden || busy.has(i) || stop.signal.aborted) return
    busy.add(i)
    const { tag, ms } = stops[i]
    try {
      const response = await fetch(relayBase + '/rollup/' + chain + '/' + tag, {
        signal: AbortSignal.any([stop.signal, AbortSignal.timeout(16000)]),
        headers: last[i] ? { 'If-None-Match': '"' + last[i].id + '"' } : {},
      })
      if (response.status !== 304) {
        if (!response.ok) throw Error()
        const block: Block = await response.json()
        if (!block.id || !block.height || !block.timestamp || !Array.isArray(block.rows))
          throw Error()
        last[i] = block
      }
      if (!stop.signal.aborted) send(i, { block: last[i], error: false })
    } catch {
      if (!stop.signal.aborted) send(i, { block: last[i] ?? null, error: true })
    } finally {
      busy.delete(i)
      if (!stop.signal.aborted) timers[i] = window.setTimeout(() => poll(i), ms)
    }
  }
  function resume() {
    timers.forEach((t) => clearTimeout(t))
    stops.forEach((_, i) => poll(i))
  }
  document.addEventListener('visibilitychange', resume)
  resume()
  return () => {
    stop.abort()
    timers.forEach((t) => clearTimeout(t))
    document.removeEventListener('visibilitychange', resume)
  }
}
