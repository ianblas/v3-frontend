import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapshotPath, betaOrigin, betaRelay } from '../src/snapshotCache.mjs'
import { onRequestGet } from '../functions/snapshot/[chain].js'

test('only an official origin can seed its matching feeds', () => {
  const path = (chain, source) => snapshotPath(betaOrigin, betaRelay, chain, source)
  assert.equal(snapshotPath('https://txstreet.com', betaRelay, 'btc'), '/snapshot/btc')
  assert.equal(snapshotPath('https://txstreet.com.invalid', betaRelay, 'btc'), undefined)
  assert.equal(path('btc'), '/snapshot/btc')
  assert.equal(path('eth', { id: 'publicnode' }), '/snapshot/eth')
  assert.equal(path('eth', { id: 'txcity' }), undefined)
  assert.equal(path('eth', { id: 'publicnode', relay: 'other' }), undefined)
  assert.equal(path('ltc'), undefined)
  assert.equal(snapshotPath('http://localhost', betaRelay, 'btc'), undefined)
  assert.equal(snapshotPath(betaOrigin, '/relay', 'btc'), undefined)
})

test('edge stores only successful full snapshots, independently per chain', async () => {
  const store = new Map()
  const cache = {
    match: async (key) => store.get(key.url)?.clone(),
    put: async (key, value) => store.set(key.url, value),
  }
  const calls = []
  const run = (chain, query = '', success = true, site = betaOrigin) =>
    onRequestGet(
      {
        request: new Request(site + '/snapshot/' + chain + query),
        params: { chain },
        waitUntil: () => {},
      },
      cache,
      async (url) => {
        calls.push(url)
        return success ? Response.json({ at: 123 }) : new Response(null, { status: 503 })
      },
    )
  assert.equal((await run('eth', '?since=1')).status, 404)
  assert.equal((await run('ltc')).status, 404)
  assert.equal((await run('btc', '', false)).status, 503)
  assert.equal(store.size, 0)
  for (const chain of ['eth', 'btc']) {
    const miss = await run(chain)
    assert.equal(miss.headers.get('X-Snapshot-Cache'), 'MISS')
    assert.equal(miss.headers.get('Cache-Control'), 'no-store')
    assert.equal(calls.at(-1), betaRelay + '/pool/' + chain + '?since=0')
    const hit = await run(chain)
    assert.equal(hit.headers.get('X-Snapshot-Cache'), 'HIT')
    assert.deepEqual(await hit.json(), await miss.json())
    assert.equal(
      store.get(betaOrigin + '/snapshot/' + chain + '?relay=server001.txstreet.com').headers.get('Cache-Control'),
      'public, max-age=' + (chain === 'eth' ? 5 : 15),
    )
  }
  assert.equal((await run('eth', '', true, 'https://txstreet.com.invalid')).status, 404)
  const prod = () => run('eth', '', true, 'https://txstreet.com')
  assert.equal((await prod()).headers.get('X-Snapshot-Cache'), 'MISS')
  assert.equal((await prod()).headers.get('X-Snapshot-Cache'), 'HIT')
  assert.equal(calls.length, 4)
})
