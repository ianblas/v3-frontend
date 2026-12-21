import { installReviewed } from './venues.mjs'
import { betaRelay, officialOrigin } from './snapshotCache.mjs'
import { relayBase } from './relayBase.mjs'
import { writable, derived } from 'svelte/store'
import curated from '../relay/contracts.json' with { type: 'json' }
import type { Transaction } from './live'
type Contract = {
  decimals?: number
  name: string
  category: string
  source: string
  house?: string
  logoURI?: string
  reviewedLogo?: boolean
}
let reviewed: Record<string, Contract> = curated
let tokens: Record<string, Contract> = {}
let notifyReview: ((revision: number) => void) | undefined
let revision = 1
const fixed = writable<Record<string, Contract>>(curated, () => {
  if (typeof document === 'undefined') return
  const edge = officialOrigin(location.origin) && relayBase === betaRelay
  const url = edge ? '/snapshot/reviewed' : relayBase + '/registry/1/reviewed'
  const controller = new AbortController()
  let timer: number
  let tag = ''
  let announced = 1
  let lastNotice = 0
  notifyReview = (value) => {
    if (!Number.isSafeInteger(value) || value < 1) return
    lastNotice = Date.now()
    announced = Math.max(announced, value)
    if (announced > revision) void poll()
  }
  let loading = false
  async function poll() {
    if (document.hidden || loading) return
    clearTimeout(timer)
    loading = true
    try {
      // A healthy observation stream already signals revisions, including on 304.
      if (revision >= announced && Date.now() - lastNotice < 20000) return
      const endpoint =
        edge && (!tag || announced > revision) ? url : relayBase + '/registry/1/reviewed'
      const response = await fetch(endpoint, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        cache: 'no-store',
        headers: tag ? { 'If-None-Match': tag } : {},
      })
      if (
        response.status !== 200 ||
        !response.headers.get('content-type')?.startsWith('application/json')
      )
        return
      const data = await response.json()
      if (controller.signal.aborted) return
      if (data.revision === revision) {
        tag = '"' + revision + '"'
        return
      }
      if (!installReviewed(data)) return
      revision = data.revision
      tag = '"' + data.revision + '"'
      reviewed = data.entries
      mergeReviewed()
    } catch {
      // Keep the last complete review across timeouts and malformed releases.
    } finally {
      loading = false
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 5000)
    }
  }
  document.addEventListener('visibilitychange', poll)
  void poll()
  return () => {
    notifyReview = undefined
    controller.abort()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', poll)
  }
})
function mergeReviewed() {
  const entries = { ...tokens }
  for (const [address, row] of Object.entries(reviewed)) {
    const token = tokens[address]
    entries[address] = {
      ...row,
      reviewedLogo: !!row.logoURI,
      decimals: token?.decimals,
      logoURI: row.logoURI ?? token?.logoURI,
    }
  }
  fixed.set(entries)
}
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
      const entries: Record<string, Contract> = {}
      for (const [id, item] of Object.entries(data.entries) as [string, Contract][]) {
        if (
          !/^0x[0-9a-f]{40}$/.test(id) ||
          !item ||
          typeof item.name !== 'string' ||
          typeof item.category !== 'string'
        )
          continue
        // A token list or observation can never assign a reviewed house.
        if (item.house && !reviewed[id]) continue
        entries[id] = {
          name: item.name,
          category: item.category,
          source: item.source,
          decimals: item.decimals,
          logoURI: item.logoURI,
        }
      }
      tokens = entries
      mergeReviewed()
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
      notifyReview?.(Number(response.headers.get('X-Registry-Revision')))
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
