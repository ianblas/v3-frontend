import { relayBase } from './relayBase.mjs'
import { readable } from 'svelte/store'
import type { Chain } from './features'

export type Quote = {
  current_price: number
  market_cap?: number
  circulating_supply?: number
  total_volume?: number
  last_updated: string
}
export const quotes = readable<Partial<Record<Chain | 'xmr', Quote>>>({}, (set) => {
  const controller = new AbortController()
  async function refresh() {
    try {
      const res = await fetch(relayBase + '/market', {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      })
      if (!res.ok) throw Error()
      const data = await res.json()
      if (!controller.signal.aborted) set(data)
    } catch {
      if (!controller.signal.aborted) set({})
    }
  }
  void refresh()
  const timer = setInterval(refresh, 120000)
  return () => {
    controller.abort()
    clearInterval(timer)
  }
})
