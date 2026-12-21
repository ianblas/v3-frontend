import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshot, observeStreet } from '../src/mods/streets.ts'
import { streetsFromPath, changeStreet } from '../src/navigation.mjs'
import { loadWorkspace } from '../src/workspace.mjs'
import { marketIndex } from '../src/market.mjs'
import { blockTooltip, transactionTooltip } from '../src/blockHover.mjs'
import { conflicts, validate } from '../src/mods/manifest.mjs'
import { codePrompt } from '../src/mods/prompts.mjs'
import { reviewSource } from '../src/mods/browser/vm.mjs'
import { approvalFor } from '../src/mods/browser/contract.mjs'
import { loadApproved } from '../src/mods/browser/direct.mjs'

const network = {
  symbol: 'qa2',
  name: 'Test',
  relay: 'https://example.org',
  color: '#ff3300',
  glyph: 'Q',
  sizeUnit: 'bytes',
  feeUnit: 'dots/byte',
  shops: [
    { id: 'store', name: 'Store' },
    { id: 'bank', name: 'Bank' },
  ],
}
const manifest = {
  api: 1,
  id: 'test-coin',
  name: 'Test coin',
  version: '1.0.0',
  author: 'Test',
  description: 'Fixture',
  network,
}
const tx = (id, fee = 1, size = 2) => ({ id, fee, size })
const block = {
  id: 'b1',
  height: 1,
  parent: 'b0',
  timestamp: 1700000000,
  limit: 10,
  used: 2,
  rows: [tx('confirmed1', 8)],
}
const pending = [
  tx('small', 1, 2),
  tx('large', 9, 8),
  { ...tx('two', 3, 4), activity: 'bank' },
  tx('huge', 4, 15),
  tx('confirmed1'),
]
const packet = { block, pending, stats: { Activity: 42 } }

test('a pasted network goes through review, activation and the native feed without a renderer override', async () => {
  const source =
    "import {defineMod} from '../../src/mods/sdk'\nexport default defineMod({manifest:" +
    JSON.stringify(manifest) +
    ', hooks:{async fetchStreet(network,signal,prefs){return ' +
    JSON.stringify(packet) +
    '}}})'
  const mod = await reviewSource(source)
  assert.deepEqual(mod.code, ['fetchStreet'])
  const origin = 'paste'
  const loaded = await loadApproved(
    { mod, enabled: true, origin, approval: await approvalFor(mod, origin) },
    () => true,
  )
  const { promise, resolve } = Promise.withResolvers()
  const stop = observeStreet({ ...loaded, prefs: {} }, resolve)
  try {
    const state = await promise
    assert.equal(state.stats.Activity, 42)
    assert.equal(state.live.block.id, 'b1')
  } finally {
    stop()
  }
  await assert.rejects(reviewSource(source.replace('"network":', '"wrong":')), /Unknown field/)
  await assert.rejects(
    reviewSource(
      source.replace(JSON.stringify(manifest), JSON.stringify({ ...manifest, network: undefined })),
    ),
    /network/,
  )
  assert.match(
    codePrompt('Create a new street for ABC', ''),
    /hooks.fetchStreet\(network,signal,prefs\)/,
  )
})

test('custom routing, swap, aliases and persisted window IDs stay scoped to approved networks', () => {
  for (const symbol of ['eth', 'ltc', 'btc', 'arb', 'base', 'arbi', 'arbitrum', 'ABC', 'a-b'])
    assert.throws(() => validate({ ...manifest, network: { ...network, symbol } }))
  assert.throws(() =>
    validate({ ...manifest, network: { ...network, shops: [network.shops[0], network.shops[0]] } }),
  )
  assert.deepEqual(conflicts(manifest, { network }), ['QA2'])
  const route = (path) => streetsFromPath(path, false, ['qa2', 'xyz'])
  assert.deepEqual(route('/v/QA2'), ['qa2'])
  assert.deepEqual(route('/v/qa2-xyz'), ['qa2', 'xyz'])
  assert.deepEqual(route('/v/btc-qa2'), ['btc', 'qa2'])
  assert.deepEqual(changeStreet(['btc', 'qa2'], 0, 'qa2', false), ['qa2', 'btc'])
  assert.deepEqual(streetsFromPath('/v/btc-qa2'), ['eth', 'btc'])
  assert.deepEqual(route('/v/qa2-qa2'), ['eth', 'btc'])
  const keys = [
    'network:qa2~tx/test%3A45',
    'network:qa2~height/20',
    'network:qa2~data/Stats',
    'network:qa2~shop/bank',
  ]
  const windows = [...keys, 'network:qa2~tx/%ff', 'network:qa2~tx/https://example.org'].map(
    (key) => ({ key }),
  )
  assert.deepEqual(
    loadWorkspace(() => JSON.stringify({ windows })).windows.map((w) => w.key),
    keys,
  )
})

test('fee packing, queue overflow, store assignments and native units', () => {
  const { live, rate } = snapshot(network, packet)
  assert.deepEqual(
    live.buses.map((b) => b.ids),
    [['large', 'small'], ['two']],
  )
  assert.deepEqual(
    live.seats.waiting.map((r) => r.id),
    ['huge'],
  )
  assert.equal(live.buses[0].load, 1)
  assert.equal(rate, '5 dots/byte')
  const tx = live.seats.rows.get('two')
  assert.equal(marketIndex('qa2', network.shops)(tx), 1)
  assert.match(
    transactionTooltip('qa2', tx, 3, false, 'Bank', tx.fee, false, network),
    /3 dots\/byte · 4 bytes/,
  )
  assert.match(blockTooltip('qa2', 0, { block, network }), /8 dots\/byte/)
})

test('chain-specific templates assign each pending ID at most once and respect capacity', () => {
  const project = (projections) => snapshot(network, { ...packet, projections })
  assert.deepEqual(
    project([[], ['two', 'small']]).live.buses.map((b) => b.ids),
    [[], ['two', 'small']],
  )
  for (const bad of [
    [['wrong']],
    [['confirmed1']],
    [['two'], ['two']],
    [['large', 'two']],
    Array(26).fill([]),
  ])
    assert.throws(() => project(bad))
  for (const rows of [
    [tx('x', -1)],
    [tx('a'), tx('a')],
    [tx('x', 0, 0)],
    [tx('x', NaN)],
    Array(10001).fill(tx('t')),
  ])
    assert.throws(() => snapshot(network, { block, pending: rows }))
})

test('pending, observed empty, blocks only, confirmed, and a replaced tip remain distinct', () => {
  let state = snapshot(network, packet)
  const next = { ...block, id: 'b2', height: 2, parent: 'b1', rows: [tx('large')] }
  state = snapshot(network, { block: next, pending }, state.archive)
  assert.deepEqual(
    state.archive.map((b) => b.id),
    ['b2', 'b1'],
  )
  assert.equal(state.live.seats.rows.has('large'), false)
  assert.equal(state.live.seats.rows.has('confirmed1'), false)
  state = snapshot(network, { block: { ...next, id: 'fork', rows: [] }, pending }, state.archive)
  assert.deepEqual(
    state.archive.map((b) => b.id),
    ['fork', 'b1'],
  )
  assert.equal(state.live.seats.rows.has('large'), true)
  assert.equal(snapshot(network, { block, pending: [] }).live.pool.ids.length, 0)
  assert.equal(snapshot(network, { block, pending: null }).live, undefined)
  assert.throws(() => snapshot(network, { block }))
})

test('disabling cancels in-flight work and drops a late response', async () => {
  const deferred = Promise.withResolvers()
  let signal
  const results = []
  const stop = observeStreet(
    {
      manifest,
      hooks: {
        fetchStreet(n, s) {
          signal = s
          return deferred.promise
        },
      },
    },
    (s) => results.push(s),
  )
  stop()
  deferred.resolve(packet)
  await new Promise((resolve) => setImmediate(resolve))
  assert.ok(signal.aborted)
  assert.deepEqual(results, [])
})
