import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addressFor, blockHeight, hashFor, localMatches, isRequestedBlock } from '../src/search.mjs'
import { windowTarget } from '../src/workspace.mjs'

test('address parsing and restored windows preserve base58 case and network ambiguity', () => {
  const mixed = '3' + 'Ga'.repeat(16)
  for (const c of ['ltc', 'btc']) {
    assert.equal(addressFor(c, mixed), mixed)
    assert.equal(windowTarget(c + ':address:' + mixed).address, mixed)
  }
  assert.equal(addressFor('eth', 'A'.repeat(40)), '0x' + 'a'.repeat(40))
  assert.equal(addressFor('btc', 'bc1Q' + 'p'.repeat(20)), '')
  assert.equal(addressFor('btc', 'L' + 'a'.repeat(33)), '')
  assert.equal(addressFor('ltc', 'LTC1' + 'Q'.repeat(26)), 'ltc1' + 'q'.repeat(26))
  assert.equal(addressFor('btc', '1' + '0'.repeat(32)), '')
})
test('typed queries normalize heights and hashes and never accept an unrelated block', () => {
  const hash = 'ab'.repeat(32),
    row = { id: 'c'.repeat(64) }
  const block = { id: hash, height: 900000, limit: 4000000, rows: [row] }
  assert.equal(hashFor('eth', hash.toUpperCase()), '0x' + hash)
  assert.equal(hashFor('btc', '0x' + hash), '')
  assert.equal(blockHeight('#900,000'), 900000)
  for (const input of ['1,00', '-1', '4294967296', '9.6', ''])
    assert.equal(blockHeight(input), undefined)
  for (const ref of ['900000', hash]) assert.ok(isRequestedBlock('btc', ref, block))
  for (const ref of ['900001', row.id]) assert.equal(isRequestedBlock('btc', ref, block), false)
  assert.equal(isRequestedBlock('btc', hash, { ...block, rows: [row, row] }), false)
  assert.equal(isRequestedBlock('eth', hash, block), false)
  const hits = localMatches('btc', 'cccccc', [block], { ids: [row.id] }, [row.id], {})
  assert.equal(hits.length, 1)
  assert.equal(hits[0].block, block)
})

import curated from '../relay/contracts.json' with { type: 'json' }
import { explorerRoute } from '../src/site/explorer.mjs'
import { projectInfo } from '../src/venues.mjs'

const router = '0x7a250d5630b4cf539739df2c5dacb4c659f2488d'
const uniswap = projectInfo(router)
const search = (value, chain = 'eth', registry = curated) =>
  localMatches(chain, value, [], null, [], registry)

test('project name searches lead with one group and retain the contracts', () => {
  const fake = '0x' + 'a'.repeat(40)
  const registry = { ...curated, [fake]: { name: 'Uniswap', category: 'token' } }
  for (const query of ['UnIsWaP', 'uni']) {
    const results = search(query, 'eth', registry)
    assert.equal(results[0].kind, 'project')
    assert.equal(results[0].id, uniswap.address)
    assert.equal(results[0].note, 'Project · 7 addresses')
    assert.equal(results.filter((r) => r.kind === 'project').length, 1)
    assert.deepEqual(
      new Set(results.slice(1).map((r) => r.id)),
      new Set(uniswap.contracts.map((c) => c.address)),
    )
    assert.equal(results.length, 8)
  }
  assert.deepEqual(
    search(fake, 'eth', registry).map((r) => r.kind),
    ['address'],
  )
  assert.equal(search('uniswap', 'btc').length, 0)
  const token = search('usdc')
  assert.equal(token[0].kind, 'project')
  assert.equal(token[0].note, 'Project · 1 address')
  assert.equal(token[1].kind, 'address')
  assert.equal(search(token[0].id)[0].kind, 'address')
})
test('contract names, prefixes and exact addresses link back to their reviewed parent', () => {
  for (const query of [
    router.toUpperCase(),
    router.slice(2),
    router.slice(0, 10),
    'Uniswap v2 Router02',
  ]) {
    const [address, project] = search(query)
    assert.equal(address.kind, 'address')
    assert.equal(address.id, router)
    assert.equal(project.kind, 'project')
    assert.equal(project.id, uniswap.address)
  }
  const hits = search(uniswap.address)
  assert.deepEqual(
    hits.map((r) => r.kind),
    ['address', 'project'],
  )
})
test('explorer project links are confined to Ethereum and survive reloads', () => {
  assert.equal(explorerRoute('#eth/projects/' + uniswap.address).project, uniswap.address)
  for (const hash of [
    '#btc/projects/' + router,
    '#eth/projects/' + router + '/x',
    '#eth/projects/bad',
  ])
    assert.equal(explorerRoute(hash).page, 'overview')
})

import { shopMatches } from '../src/search.mjs'
import { venues } from '../src/venues.mjs'
test('search follows the chain shop lists including aliases and mod networks', () => {
  const builtins = ['btc', 'ltc'].map((symbol) => ({
    symbol,
    name: symbol === 'btc' ? 'Bitcoin' : 'Litecoin',
    shops: venues[symbol],
  }))
  const mod = {
    symbol: 'foo',
    name: 'FooCoin',
    shops: [
      { name: 'Moon Cafe', id: 'moon' },
      { name: 'Taproot', id: 'tree' },
    ],
  }
  for (const [query, chain, id] of [
    ['op return', 'btc', 'op-return'],
    ['BTC OP_RETURN', 'btc', 'op-return'],
    ['taproot', 'btc', 'taproot'],
    ['ordinal', 'btc', 'inscription'],
    ['Inscription', 'btc', 'inscription'],
    ['Litecoin Space', 'ltc', 'litecoin-space'],
    ['ltcspace', 'ltc', 'litecoin-space'],
    ['moon caf', 'foo', 'moon'],
    ['FooCoin Moon', 'foo', 'moon'],
  ]) {
    const match = shopMatches(query, [...builtins, mod])[0]
    assert.equal(match.chain, chain)
    assert.equal(match.id, id)
    if (chain !== 'foo') assert.equal(explorerRoute('#' + chain + '/activity/' + id).shop, id)
  }
  assert.equal(shopMatches('taproot', [...builtins, mod]).length, 2)
  assert.equal(shopMatches('moon', builtins).length, 0)
  assert.equal(explorerRoute('#ltc/activity/taproot').shop, undefined)
  assert.equal(explorerRoute('#btc/activity/taproot/extra').shop, undefined)
})
