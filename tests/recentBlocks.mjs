import test from 'node:test'
import assert from 'node:assert/strict'
import { linkedBlocks, blockAge } from '../src/recentBlocks.mjs'

const chain = [5, 4, 3, 2, 1].map((height) => ({
  id: 'b' + height,
  parent: 'b' + (height - 1),
  height,
}))
test('recent blocks fill gaps by parent without changing live history', () => {
  const seen = [chain[0], chain[2]]
  const cache = new Map(chain.slice(1).map((b) => [b.id, b]))
  assert.deepEqual(linkedBlocks(seen, cache, 4), chain.slice(0, 4))
  assert.deepEqual(seen, [chain[0], chain[2]])
  assert.deepEqual(linkedBlocks([], cache, 4), [])
})
test('a missing parent or reorg never splices another branch into the list', () => {
  const replaced = { ...chain[0], parent: 'alternate' }
  assert.deepEqual(linkedBlocks([replaced, ...chain.slice(1)], new Map(), 4), [replaced])
  assert.deepEqual(linkedBlocks([chain[0]], new Map([['b4', { id: 'b4', height: 3 }]]), 4), [
    chain[0],
  ])
})
test('ages use the block timestamp and handle clock skew', () => {
  assert.equal(blockAge(120, 100000), '0s ago')
  assert.equal(blockAge(40, 100000), '1m ago')
  assert.equal(blockAge(10, 3610000), '1h ago')
})
