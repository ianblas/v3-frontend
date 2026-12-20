import { relayBase } from './relayBase.mjs'
import { writable, derived } from 'svelte/store'
import curated from '../relay/contracts.json'
import type { Transaction } from './live'
type Contract = {
  decimals?: number
  name: string
  category: string
  source: string
  house?: string
  logoURI?: string
}
const fixed = writable<Record<string, Contract>>(curated)
const observed = writable<Record<string, Contract>>({})
export const registry = derived([fixed, observed], ([known, recent]) => ({ ...recent, ...known }))
export const labels = derived(registry, (entries) =>
  Object.fromEntries(Object.entries(entries).map(([id, c]) => [id, c.name])),
)
export async function refreshContracts() {
  try {
    const response = await fetch(relayBase + '/registry/1?logos=1', {
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) return
    const data = await response.json()
    if (data.version === 1 && data.chainId === 1 && data.entries) {
      const entries: Record<string, Contract> = { ...curated }
      for (const [id, item] of Object.entries(data.entries) as [string, Contract][]) {
        if (
          !/^0x[0-9a-f]{40}$/.test(id) ||
          !item ||
          typeof item.name !== 'string' ||
          typeof item.category !== 'string'
        )
          continue
        entries[id] = entries[id]
          ? { ...entries[id], decimals: item.decimals, logoURI: item.logoURI }
          : {
              name: item.name,
              category: item.category,
              source: item.source,
              decimals: item.decimals,
              logoURI: item.logoURI,
            }
      }
      fixed.set(entries)
    }
  } catch {
    /* Retain the last list while the relay reconnects. */
  }
}
const tokenMethods: Record<string, string> = {
  '0xa9059cbb': 'Transfer',
  '0x095ea7b3': 'Approve',
  '0x23b872dd': 'Transfer from',
}
export function describe(tx: Transaction, entries: Record<string, Contract>) {
  if (!tx.to) return 'Contract creation'
  const entry = entries[tx.to.toLowerCase()]
  if (entry) {
    if (entry.name === 'Wrapped Ether' && entry.source === 'TxStreet') {
      if (tx.selector === '0xd0e30db0') return 'Wrapped Ether · Deposit'
      if (tx.selector === '0x2e1a7d4d') return 'Wrapped Ether · Withdraw'
    }
    const method = ['token', 'ERC-20-like'].includes(entry.category)
      ? tokenMethods[tx.selector ?? '']
      : null
    return entry.name + (method ? ' · ' + method : '')
  }
  if (tx.selector === 'empty') return tx.amount === '0' ? 'No calldata' : 'ETH value'
  return tx.selector ? 'Call · ' + tx.selector : 'Unknown destination'
}

// Optional activity annotations have their own cursor. The one-hour
// token list cache never delays a newly discovered contract.
export function observeProjects() {
  let cursor = 0
  const controller = new AbortController()
  const projects = new Map<string, Contract>()
  let timer: number
  async function load() {
    try {
      if (document.hidden) return
      const response = await fetch(relayBase + '/registry/1/observed?since=' + cursor, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      })
      if (!response.ok) return
      const data = await response.json()
      if (
        data.version !== 1 ||
        data.chainId !== 1 ||
        !Number.isSafeInteger(data.updatedAt) ||
        !data.entries ||
        controller.signal.aborted
      )
        return
      if (cursor > data.updatedAt) projects.clear()
      for (const [id, c] of Object.entries(data.entries) as [string, Contract][]) {
        if (
          !/^0x[0-9a-f]{40}$/.test(id) ||
          !c ||
          typeof c.name !== 'string' ||
          !c.name ||
          typeof c.category !== 'string' ||
          typeof c.source !== 'string'
        )
          continue
        projects.delete(id)
        projects.set(id, {
          name: c.name.slice(0, 64),
          category: c.category,
          source: c.source,
          logoURI: c.logoURI,
        })
      }
      while (projects.size > 512) projects.delete(projects.keys().next().value!)
      observed.set(Object.fromEntries(projects))
      cursor = data.updatedAt
    } catch {
      /* Annotations can lag without stopping the street. */
    } finally {
      if (!controller.signal.aborted) timer = window.setTimeout(load, 10000)
    }
  }
  void load()
  return () => {
    controller.abort()
    clearTimeout(timer)
  }
}
