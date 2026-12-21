import { officialOrigin, betaRelay } from '../../src/snapshotCache.mjs'

const lifetime = { eth: 5, btc: 15 }

export async function onRequestGet(
  { request, params, waitUntil },
  cache = caches.default,
  originFetch = fetch,
) {
  const chain = params.chain
  const url = new URL(request.url)
  if (!officialOrigin(url.origin) || (chain !== 'eth' && chain !== 'btc') || url.search)
    return new Response(null, { status: 404 })

  // A fixed URL per chain, independent of cookies, credentials or client headers.
  const key = new Request(url.origin + '/snapshot/' + chain + '?relay=' + new URL(betaRelay).hostname)
  let response = await cache.match(key)
  const hit = !!response
  if (!hit) {
    const upstream = await originFetch(betaRelay + '/pool/' + chain + '?since=0', {
      redirect: 'manual',
    })
    if (
      upstream.status !== 200 ||
      !upstream.headers.get('Content-Type')?.startsWith('application/json')
    )
      return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    response = new Response(upstream.body, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=' + lifetime[chain],
      },
    })
    waitUntil(cache.put(key, response.clone()).catch(() => {}))
  }
  return new Response(response.body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Snapshot-Cache': hit ? 'HIT' : 'MISS',
    },
  })
}
