// Share a tiny street cast across visitors. No live sockets or full blocks on the landing page.
import { officialOrigin, betaRelay } from '../../src/snapshotCache.mjs'
import { validate } from '../../src/validateRegistry.mjs'
import { venues } from '../../src/venues.mjs'

export function rankShops(block, chain, registry) {
  const shops = chain === 'eth' ? registry.projects : venues.btc
  const counts = new Map()
  const seen = new Set()
  for (const tx of block.rows) {
    const id = chain === 'eth' ? registry.entries[tx.to?.toLowerCase()]?.house : tx.activity
    if (!id || !tx.id || seen.has(tx.id)) continue
    seen.add(tx.id)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return shops
    .filter((s) => counts.has(s.id))
    .sort((a, b) => counts.get(b.id) - counts.get(a.id))
    .slice(0, 3)
    .map(({ id, name, icon, color }) => ({ id, name, icon, color }))
}

export async function onRequestGet({ request, waitUntil }, cache = caches.default, read = fetch) {
  const url = new URL(request.url)
  if (!officialOrigin(url.origin) || url.search) return new Response(null, { status: 404 })
  const key = new Request(url.href + '?relay=' + new URL(betaRelay).hostname)
  const cached = await cache.match(key)
  if (cached) return cached
  async function get(path) {
    const res = await read(betaRelay + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error('Street feed unavailable')
    return res.json()
  }
  const [eth, btc] = await Promise.allSettled([
    Promise.all([get('/blocks/eth'), get('/registry/1/reviewed')]).then(([block, registry]) => {
      validate(registry)
      return rankShops(block, 'eth', registry)
    }),
    get('/blocks/btc').then((block) => rankShops(block, 'btc')),
  ])
  const result = Response.json(
    {
      eth: eth.status === 'fulfilled' ? eth.value : [],
      btc: btc.status === 'fulfilled' ? btc.value : [],
    },
    {
      headers: {
        'Cache-Control':
          'public, max-age=' +
          (eth.status === 'fulfilled' && btc.status === 'fulfilled' ? 180 : 45),
      },
    },
  )
  waitUntil(cache.put(key, result.clone()).catch(() => {}))
  return result
}
