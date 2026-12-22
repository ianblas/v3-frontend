import { addressFor, hashFor } from './search.mjs'

/** @typedef {{chain: import('./features').Chain, kind: 'tx' | 'address' | 'block', id: string}} SharedItem */

/** @returns {SharedItem | null} */
export function sharedItem(chain, kind, value) {
  if (!['eth', 'btc', 'ltc', 'bch', 'xmr'].includes(chain) || typeof value !== 'string') return null
  const id =
    kind === 'tx' || kind === 'block'
      ? hashFor(chain, value)
      : kind === 'address'
        ? addressFor(chain, value)
        : ''
  return id ? { chain, kind, id } : null
}

// Never inherit the sender's query string, visualizer settings or Studio rule.
export function sharePath(chain, kind, value) {
  const item = sharedItem(chain, kind, value)
  return item ? '/' + chain + '/' + kind + '/' + item.id : ''
}

// undefined is a normal app route. Malformed explorer links get an error page.
export function readShare(path) {
  const [, chain, kind, id, ...tail] = path.replace(/\/$/, '').split('/')
  if (kind !== 'tx' && kind !== 'address' && kind !== 'block') return undefined
  return tail.length ? null : sharedItem(chain, kind, id)
}

/** @param {SharedItem} item */
export function visualizerPath(item) {
  return '/v/' + item.chain + '?' + item.kind + '=' + item.id
}

/** @param {URL} url */
export function readFocus(url) {
  const match = /^\/v\/(eth|btc|ltc|bch|xmr)\/?$/.exec(url.pathname)
  if (!match) return null
  const params = url.searchParams
  const keys = ['tx', 'address', 'block'].filter((k) => params.has(k))
  if (keys.length !== 1) return null
  const [kind] = keys
  if (params.getAll(kind).length !== 1) return null
  return sharedItem(match[1], kind, params.get(kind))
}
