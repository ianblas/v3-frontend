import { writable, derived } from 'svelte/store'
import { sharePath } from './sharing.mjs'

const key = 'txstreet.explorer'
const hosts = {
  xmr: 'xmrchain.net',
  eth: 'etherscan.io',
  bch: 'bchexplorer.cash',
  btc: 'mempool.space',
  ltc: 'litecoinspace.org',
}
const read = () => {
  try {
    return localStorage.getItem(key) !== 'external'
  } catch {
    return true
  }
}
export const useTxStreet = writable(read(), (set) => {
  if (typeof window === 'undefined') return
  const update = () => set(read())
  window.addEventListener('storage', update)
  return () => window.removeEventListener('storage', update)
})
export function chooseExplorer(enabled) {
  useTxStreet.set(enabled)
  try {
    localStorage.setItem(key, enabled ? 'txstreet' : 'external')
  } catch {}
}
export function explorerLink(internal, chain, kind, id, height) {
  const path = sharePath(chain, kind, id)
  if (internal && path) return path
  const value = kind === 'block' && chain === 'eth' && height != null ? height : id
  return 'https://' + hosts[chain] + '/' + kind + '/' + encodeURIComponent(value)
}
export const explorer = derived(
  useTxStreet,
  (internal) =>
    (chain, kind, id, height = undefined) =>
      explorerLink(internal, chain, kind, id, height),
)

// Keep the real href available for copying and modified clicks. Only intercept
// plain clicks when the destination is a TxStreet record with an inspector.
export function recordLink(href, inspect) {
  if (!href.startsWith('/')) return { href, target: '_blank', rel: 'noopener noreferrer' }
  if (!inspect) return { href }
  return {
    href,
    onclick(event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return
      event.preventDefault()
      inspect()
    },
  }
}
