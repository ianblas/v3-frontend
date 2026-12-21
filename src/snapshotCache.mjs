// Never seed a fork or custom source with the beta's cursor.
export const betaOrigin = 'https://txstreet-beta.pages.dev'
export const betaRelay = 'https://server001.txstreet.com'

export const officialOrigin = (origin) => origin === betaOrigin || origin === 'https://txstreet.com'

export function snapshotPath(origin, relay, chain, source) {
  if (!officialOrigin(origin) || relay !== betaRelay || source?.relay || source?.wire) return
  if (chain === 'btc' && !source) return '/snapshot/btc'
  if (chain === 'eth' && source?.id === 'publicnode') return '/snapshot/eth'
}
