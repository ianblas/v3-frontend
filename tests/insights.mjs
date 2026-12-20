import test from 'node:test'
import assert from 'node:assert/strict'
import { tipAt, busStats } from '../src/insights.mjs'
import { applyPool } from '../src/projections.mjs'
test('bus tips respect the fee cap and aggregate native value without dropping wei', () => {
  const rows = [
    { from: 'a', amount: '1000000000000000001', cap: 12, priority: 5, fee: 12 },
    { from: 'a', amount: '9', fee: 11 },
  ]
  assert.equal(tipAt(rows[0], 10), 2)
  assert.equal(tipAt(rows[0], 13), -1)
  assert.deepEqual(busStats(rows, 10), { senders: 1, value: '1000000000000000010', median: 1.5 })
})
test('Litecoin snapshots use complete inventories and leave aggregate rosters unassigned', () => {
  const snapshot = { at: 1, total: 2, ids: ['one', 'two'], blocks: [{ nTx: 2, blockVSize: 800 }] }
  const pool = applyPool(null, snapshot, 'ltc')
  assert.equal(pool.ids.length, 2)
  assert.equal(pool.rows.length, 0)
  assert.throws(() => applyPool(null, { ...snapshot, total: 3 }, 'ltc'))
})
import { compareBus } from '../src/insights.mjs'
test('only the direct child settles a bus and unknown riders stay separate', () => {
  const block = { id: 'parent', height: 2 }
  const child = { parent: 'parent', height: 3, rows: [{ id: 'one' }, { id: 'extra' }] }
  const ids = ['one', 'two']
  assert.equal(
    compareBus(
      block,
      [
        { ...child, parent: 'other' },
        { ...child, height: 4 },
      ],
      ids,
    ),
    null,
  )
  const result = compareBus(block, [child], ids)
  assert.equal(result.landed, 1)
  assert.deepEqual([...result.missing], ['two'])
})
