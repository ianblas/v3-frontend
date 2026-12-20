import test from 'node:test'
import assert from 'node:assert/strict'
import { streetsFromPath, changeStreet, windowId } from '../src/navigation.mjs'
test('v2 street URLs keep side order, handle single streets and reject unsupported pairs', () => {
  assert.deepEqual(streetsFromPath('/v/LTC-ETH/'), ['ltc', 'eth'])
  assert.deepEqual(streetsFromPath('/v/btc'), ['btc'])
  for (const path of ['/', '/v/eth-eth', '/v/missing', '/v/ltc-eth-btc'])
    assert.deepEqual(streetsFromPath(path), ['eth', 'btc'])
})
test('swaps and mobile choices round trip through the same URL format', () => {
  const initial = ['btc', 'eth']
  for (const [i, coin, narrow, expected] of [
    [1, 'ltc', false, ['btc', 'ltc']],
    [0, 'eth', false, ['eth', 'btc']],
    [0, 'ltc', true, ['ltc']],
  ]) {
    const result = changeStreet(initial, i, coin, narrow)
    assert.deepEqual(streetsFromPath('/v/' + result.join('-')), expected)
  }
  assert.deepEqual(initial, ['btc', 'eth'])
})
test('a focused right street can switch coins and add either partner on the right', () => {
  const [left, right] = streetsFromPath('/v/eth-btc')
  const solo = streetsFromPath('/v/' + right)
  assert.deepEqual(solo, ['btc'])
  const changed = changeStreet(solo, 0, 'ltc', false)
  assert.deepEqual(changed, ['ltc'])
  for (const coin of [left, right]) {
    const split = changeStreet(changed, 1, coin, false)
    assert.deepEqual(streetsFromPath('/v/' + split.join('-')), ['ltc', coin])
  }
})
test('transaction windows persist across confirmation and are distinct by chain and full ID', () => {
  const block = { id: 'parent', height: 100 },
    pool = { at: 1 }
  const id = '0x' + 'a'.repeat(64)
  const first = windowId('eth', block, id, pool)
  assert.equal(first, windowId('eth', { id: 'next' }, id.toUpperCase()))
  assert.notEqual(first, windowId('eth', block, id.slice(0, 24) + 'b' + id.slice(25), pool))
  assert.notEqual(windowId('btc', block, 'one'), windowId('ltc', block, 'one'))
})
test('future heights survive queue movement while distinct buses, blocks and houses have separate windows', () => {
  const block = { id: 'parent', height: 100 }
  const keys = [
    windowId('eth', block, 'bus:0', { at: 1 }),
    windowId('eth', block, 'bus:1', { at: 1 }),
    windowId('btc', block, 'bus:0', { at: 2 }),
    windowId('eth', block, '', null, 'Transactions'),
    windowId('eth', { id: 'next' }, '', null, 'Transactions'),
    windowId('eth', block, '', null, '', 'usdc'),
    windowId('eth', block, '', null, '', 'tether'),
  ]
  assert.equal(new Set(keys).size, keys.length)
  assert.equal(keys[0], 'eth:bus:h101')
  assert.equal(
    keys[1],
    windowId('eth', { id: 'new', height: 101 }, 'bus:0', { at: 2, source: 'other' }),
  )
})

test('rollup streets preserve side order and normalize old Arbitrum names', () => {
  assert.deepEqual(streetsFromPath('/v/arb-base', true), ['arb', 'base'])
  assert.deepEqual(streetsFromPath('/v/ARBI-ETH', true), ['arb', 'eth'])
  assert.deepEqual(streetsFromPath('/v/arb-arbitrum', true), ['eth', 'btc'])
})

test('release links retain the available street and fall back for L2-only links', () => {
  for (const path of ['/v/arb-base', '/v/Arbitrum', '/v/base'])
    assert.deepEqual(streetsFromPath(path), ['eth', 'btc'])
  assert.deepEqual(streetsFromPath('/v/ARBI-LTC'), ['ltc'])
  assert.deepEqual(streetsFromPath('/v/btc-base'), ['btc'])
})
