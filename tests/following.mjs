import test from 'node:test'
import assert from 'node:assert/strict'
import { receiptsFor, watchItems } from '../src/following.mjs'
test('following separates projections, missing observations and confirmed transactions', () => {
  const ids = ['one', 'two', 'three']
  const pool = { ids: ['one', 'two'] }
  const buses = [{ ids: ['one'] }, { count: 1 }]
  const status = (blocks, receipts) =>
    watchItems(ids, pool, buses, blocks, receipts).map((item) => item.status)
  assert.deepEqual(status([], {}), ['Pending', 'Pending', 'Not in pool'])
  const blocks = [{ height: 42, id: 'a', rows: [{ id: 'one' }] }]
  const receipts = receiptsFor(ids, blocks, {})
  assert.equal(status(blocks, receipts)[0], 'Confirmed #42')
  assert.equal(watchItems(ids, null, [], [], receipts)[0].status, 'Seen in #42')
  assert.equal(watchItems(ids, null, [], [], receipts)[1].status, 'Feed unavailable')
  assert.deepEqual(receiptsFor(ids, [{ height: 42, id: 'b', rows: [] }], receipts), {})
  assert.deepEqual(receiptsFor([], blocks, receipts), {})
})
