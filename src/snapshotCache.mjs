// Never seed a fork or custom source with the beta's cursor.
export const betaOrigin = 'https://txstreet-beta.pages.dev'
export const betaRelay = 'https://vps-bb83937b.vps.ovh.us'

export function snapshotPath(origin, relay, chain, source) {
  if (origin !== betaOrigin || relay !== betaRelay || source?.relay || source?.wire) return
  if (chain === 'btc' && !source) return '/snapshot/btc'
  if (chain === 'eth' && source?.id === 'publicnode') return '/snapshot/eth'
}
