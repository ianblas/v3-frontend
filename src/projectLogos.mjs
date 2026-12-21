// Chain 1 is keyed by contract address, never by the token symbol.
export function logoFor(entry) {
  const id = entry?.house
  if (!entry?.reviewedLogo && ['usdc', 'tether', 'uniswap'].includes(id)) return '/art/' + id + '.png'
  const uri = entry?.logoURI
  if (typeof uri !== 'string' || uri.length > 512) return ''
  try {
    const url = new URL(uri)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return ''
    if (
      [
        'assets.coingecko.com',
        'coin-images.coingecko.com',
        's2.coinmarketcap.com',
        'assets.kraken.com',
      ].includes(url.hostname)
    )
      return url.href
    if (
      url.hostname === 'raw.githubusercontent.com' &&
      /^\/(trustwallet\/assets|Uniswap)\//.test(url.pathname)
    )
      return url.href
  } catch {}
  return ''
}
