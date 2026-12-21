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
  assert.equal(calls, 4)
  for (const url of ['https://example.org/snapshot/street', request.url + '?chain=ltc'])
    assert.equal((await onRequestGet({ request: new Request(url) }, cache, read)).status, 404)
  stored = undefined
  responses.delete('/registry/1/reviewed')
  const partial = await onRequestGet(context, cache, read)
  assert.match(partial.headers.get('cache-control'), /max-age=45/)
  assert.deepEqual(await partial.json(), { eth: [], btc: list.btc })
})

import { shopRotation } from '../src/site/shopRotation.mjs'
test('each cycle shows every shop once and refreshing the list preserves the recent gap', () => {
  const rows = Array.from({ length: 27 }, (_, i) => ({
    id: 'token-' + i,
    name: 'TOKEN' + i,
    icon: '',
    color: 128,
  }))
  const shops = shopRotation({ eth: rows, btc: [] })
  let seen = []
  for (let round = 0; round < 4; round++) {
    const cycle = new Set()
    for (const _ of rows) {
      const name = shops.take().name
      assert.ok(!seen.slice(-22).includes(name))
      cycle.add(name)
      seen.push(name)
    }
    assert.equal(cycle.size, 27)
    shops.update({ eth: rows.toReversed() })
  }
})
test('only linked blocks and listed contracts expand the ETH selection', async () => {
  const addresses = Array.from({ length: 12 }, (_, i) => '0x' + String(i).padStart(40, '0'))
  const tokens = {
    chainId: 1,
    entries: Object.fromEntries(
      addresses.map((a, i) => [
        a,
        { category: 'token', name: 'TOK' + i, source: 'Uniswap default list' },
      ]),
    ),
  }
  const rows = addresses.map((to, i) => ({ id: String(i), to }))
  const responses = {
    '/registry/1': tokens,
    '/registry/1/reviewed': registry,
    '/blocks/btc': btc,
    '/blocks/eth': { height: 15, parent: 'a', rows: rows.slice(0, 5) },
    '/blocks/eth/14': { id: 'a', parent: 'b', rows: rows.slice(5, 11) },
    '/blocks/eth/13': { id: 'fork', rows: rows.slice(11) },
  }
  const res = await onRequestGet(
    { request: new Request(betaOrigin + '/snapshot/street'), waitUntil() {} },
    { match: async () => null, put: async () => {} },
    async (url) => Response.json(responses[new URL(url).pathname]),
  )
  const shops = (await res.json()).eth
  assert.equal(shops.length, 11)
  assert.ok(!shops.some((s) => s.name === 'TOK11'))
})
