import { officialOrigin, betaRelay } from '../../src/snapshotCache.mjs'

const lifetime = { eth: 5, btc: 15, reviewed: 3 }

export async function onRequestGet(
  { request, params, waitUntil },
  cache = caches.default,
  originFetch = fetch,
) {
  const chain = params.chain
  const reviewed = chain === 'reviewed'
  const url = new URL(request.url)
  if (
    !officialOrigin(url.origin) ||
    (chain !== 'eth' && chain !== 'btc' && !reviewed) ||
    url.search
  )
    return new Response(null, { status: 404 })

  // A fixed URL per chain, independent of cookies, credentials or client headers.
  const key = new Request(
    url.origin + '/snapshot/' + chain + '?relay=' + new URL(betaRelay).hostname,
  )
  let response = await cache.match(key)
  const hit = !!response
  if (!hit) {
    const upstream = await originFetch(
      betaRelay + (reviewed ? '/registry/1/reviewed' : '/pool/' + chain + '?since=0'),
      {
        redirect: 'manual',
      },
    )
    if (
      upstream.status !== 200 ||
      !upstream.headers.get('Content-Type')?.startsWith('application/json')
    )
      return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    response = new Response(upstream.body, {
      headers: {
        ...(reviewed && upstream.headers.has('ETag') ? { ETag: upstream.headers.get('ETag') } : {}),
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=' + lifetime[chain],
      },
    })
    waitUntil(cache.put(key, response.clone()).catch(() => {}))
  }
  const tag = reviewed && response.headers.get('ETag')
  if (tag && request.headers.get('If-None-Match') === tag)
    return new Response(null, { status: 304, headers: { ETag: tag, 'Cache-Control': 'no-store' } })
  return new Response(response.body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...(tag ? { ETag: tag } : {}),
      'X-Snapshot-Cache': hit ? 'HIT' : 'MISS',
    },
  })
}
