import test from 'node:test'
import assert from 'node:assert/strict'
import { onRequestGet, rankShops } from '../functions/snapshot/street.js'
import { betaOrigin, betaRelay } from '../src/snapshotCache.mjs'
import projects from '../relay/projects.json' with { type: 'json' }
import entries from '../relay/contracts.json' with { type: 'json' }

const registry = { version: 1, chainId: 1, revision: 1, projects, entries }
const [router, other] = Object.keys(entries).filter((key) => entries[key].house === 'uniswap')
const eth = {
  rows: [
    { id: 'one', to: projects[0].address },
    { id: 'one', to: projects[0].address },
    { id: 'two', to: router.toUpperCase() },
    { id: 'three', to: other },
    { id: 'four', to: 'unknown' },
  ],
}
const btc = {
  rows: [
    { id: 'five', activity: 'taproot' },
    { id: 'six', activity: 'op-return' },
    { id: 'seven', activity: 'op-return' },
    { id: 'eight', activity: 'litecoin-space' },
  ],
}
test('street ranks unique transactions by reviewed ETH project and known Bitcoin activity', () => {
  assert.deepEqual(
    rankShops(eth, 'eth', registry).map((s) => s.id),
    ['uniswap', 'usdc'],
  )
  assert.deepEqual(
    rankShops(btc, 'btc').map((s) => s.id),
    ['op-return', 'taproot'],
  )
})
test('edge shares only storefront details and isolates failed chains', async () => {
  const request = new Request(betaOrigin + '/snapshot/street')
  let stored
  const cache = {
    match: async () => stored?.clone(),
    put: async (k, v) => {
      stored = v
    },
  }
  const context = { request, waitUntil: () => {} }
  const responses = new Map([
    ['/blocks/eth', eth],
    ['/blocks/btc', btc],
    ['/registry/1/reviewed', registry],
  ])
  let calls = 0
  const read = async (url, options) => {
    calls++
    assert.equal(options.redirect, 'manual')
    assert.equal(new URL(url).origin, betaRelay)
    return Response.json(responses.get(new URL(url).pathname))
  }
  const response = await onRequestGet(context, cache, read)
  assert.match(response.headers.get('cache-control'), /max-age=180/)
  const list = await response.json()
  assert.deepEqual(Object.keys(list), ['eth', 'btc'])
  assert.equal(list.eth.length, 2)
  assert.equal(list.btc.length, 2)
  for (const shop of [...list.eth, ...list.btc])
    assert.deepEqual(Object.keys(shop).sort(), ['color', 'icon', 'id', 'name'])
  assert.deepEqual(await (await onRequestGet(context, cache, read)).json(), list)
  assert.equal(calls, 3)
  for (const url of ['https://example.org/snapshot/street', request.url + '?chain=ltc'])
    assert.equal((await onRequestGet({ request: new Request(url) }, cache, read)).status, 404)
  stored = undefined
  responses.delete('/registry/1/reviewed')
  const partial = await onRequestGet(context, cache, read)
  assert.match(partial.headers.get('cache-control'), /max-age=45/)
  assert.deepEqual(await partial.json(), { eth: [], btc: list.btc })
})
