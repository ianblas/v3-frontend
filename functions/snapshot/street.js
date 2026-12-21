// Share a tiny street cast across visitors. No live sockets or full blocks on the landing page.
import { officialOrigin, betaRelay } from '../../src/snapshotCache.mjs'
import { validate } from '../../src/validateRegistry.mjs'
import { venues } from '../../src/venues.mjs'

const colors = [0x277877, 0x7851a9, 0xab473d, 0x3068ab, 0xad6526, 0x377d50, 0x944578, 0x395477]
export function rankShops(block, chain, registry, tokens = {}) {
  const shops = chain === 'eth' ? [...registry.projects] : venues.btc
  const counts = new Map()
  const seen = new Set()
  for (const tx of block.rows) {
    const address = tx.to?.toLowerCase()
    let id = chain === 'eth' ? registry.entries[address]?.house : tx.activity
    // Never infer membership from a ticker. Only exact listed token addresses qualify.
    if (!id && chain === 'eth' && /^0x[0-9a-f]{40}$/.test(address)) {
      const token = tokens[address]
      if (
        token?.source !== 'Uniswap default list' ||
        token.category !== 'token' ||
        !/^[a-z0-9._+-]{1,24}$/i.test(token.name)
      )
        continue
      id = 'token-' + address
      if (!counts.has(id))
        shops.push({
          id,
          name: token.name,
          icon: '',
          color: colors[parseInt(address.slice(-4), 16) % colors.length],
        })
    }
    if (!id || !tx.id || seen.has(tx.id)) continue
    seen.add(tx.id)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return shops
    .filter((s) => counts.has(s.id))
    .sort((a, b) => counts.get(b.id) - counts.get(a.id))
    .slice(0, 30)
    .map(({ id, name, icon, color }) => ({ id, name, icon, color }))
}

export async function onRequestGet({ request, waitUntil }, cache = caches.default, read = fetch) {
  const url = new URL(request.url)
  if (!officialOrigin(url.origin) || url.search) return new Response(null, { status: 404 })
  const key = new Request(url.href + '?v=2&relay=' + new URL(betaRelay).hostname)
  const cached = await cache.match(key)
  if (cached) return cached
  async function get(path, timeout = 5000) {
    const res = await read(betaRelay + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
    })
    if (!res.ok) throw Error('Street feed unavailable')
    return res.json()
  }
  async function recentEthereum() {
    const head = await get('/blocks/eth')
    if (!Number.isSafeInteger(head.height) || head.height < 2) return head
    const previous = await Promise.all(
      [1, 2].map((offset) => get('/blocks/eth/' + (head.height - offset), 1500).catch(() => null)),
    )
    const rows = [...head.rows]
    let child = head
    for (const block of previous) {
      if (!block?.id || block.id !== child.parent || !Array.isArray(block.rows)) break
      rows.push(...block.rows)
      child = block
    }
    return { rows }
  }
  const [eth, btc] = await Promise.allSettled([
    Promise.all([
      recentEthereum(),
      get('/registry/1/reviewed'),
      get('/registry/1', 2500).catch(() => null),
    ]).then(([block, registry, tokens]) => {
      validate(registry)
      return rankShops(block, 'eth', registry, tokens?.chainId === 1 ? tokens.entries : undefined)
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
