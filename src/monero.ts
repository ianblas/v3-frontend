import type { StreetSnapshot, StreetRow } from './mods/sdk'
import { poolSocket } from './processor'
import { applyMonero } from './moneroWire.mjs'
import type { Running } from './mods/sdk'
import { relayBase } from './relayBase.mjs'

// Built in to the picker, using the same native network interface as extensions.
export const monero: Running = {
  prefs: {},
  manifest: {
    api: 1,
    id: 'monero',
    version: '1.0.0',
    name: 'Monero',
    author: 'TxStreet',
    description: 'Monero mainnet blocks and public transaction pool.',
    network: {
      symbol: 'xmr',
      name: 'Monero',
      color: '#ff7626',
      glyph: 'M',
      relay: relayBase + '/street/xmr',
      feeUnit: 'nXMR/B',
      sizeUnit: 'B',
      pollMs: 3000,
    },
  },
  hooks: {
    async fetchStreet(network, signal) {
      const response = await fetch(network.relay, { signal, credentials: 'omit' })
      if (!response.ok) throw Error('Monero unavailable')
      return response.json()
    },
  },
}

type Packet = StreetSnapshot & { at: number }
type Delta = {
  base: number
  at: number
  added: StreetRow[]
  removed: string[]
  stats: Packet['stats']
}
export function moneroStream(signal: AbortSignal) {
  const receive = poolSocket('xmr', signal)
  let last: Packet | undefined
  return async () => {
    const response = await receive(last?.at ?? 0)
    if (!response?.ok) {
      last = undefined
      return
    }
    try {
      const packet: Packet | Delta = await response.json()
      const next: Packet = applyMonero(last, packet)
      last = next
      return next
    } catch {
      last = undefined
      return
    }
  }
}

export const cityMonero: Running = {
  ...monero,
  manifest: {
    ...monero.manifest,
    network: { ...monero.manifest.network!, relay: relayBase + '/city/xmr', pollMs: 10500 },
  },
  hooks: {
    async fetchStreet(network, signal) {
      return monero.hooks.fetchStreet!(network, signal, monero.prefs)
    },
  },
}
