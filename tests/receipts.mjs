import test from 'node:test'
import assert from 'node:assert/strict'
import { tokenDeltas, fees, topics, decimal, decodeLog, zero } from '../src/receipts.mjs'
import { blockCSV, groups } from '../src/blockTools.mjs'
const hex = (n) => BigInt(n).toString(16).padStart(64, '0')
const addr = (n) => '0x' + hex(n).slice(24)
function event(kind, t, data) {
  return {
    address: addr(7),
    topics: [topics[kind], ...t.map((x) => '0x' + hex(x))],
    data: '0x' + data.map(hex).join(''),
  }
}
test('Transfer, approval and operator shapes retain exact units and token IDs', () => {
  const big = 2n ** 255n + 1n
  const t = decodeLog(event('transfer', [0, 1], [big]))
  assert.equal(t.value, String(big))
  assert.equal(t.from, zero)
  assert.equal(decimal('1234567891234567890123456', 18), '1234567.891234567890123456')
  assert.equal(decimal('10000', undefined), '10000 raw units')
  assert.equal(decodeLog(event('approval', [1, 2, 3], [])).token, '3')
  assert.equal(decodeLog(event('transfer', [1, 2, big], [])).token, String(big))
  assert.equal(decodeLog(event('operator', [1, 2], [0])).kind, 'Operator revoked')
  assert.equal(decodeLog(event('operator', [1, 2], [2])), undefined)
  assert.equal(decodeLog(event('transfer', [1, 2, 3], [4])), undefined)
  assert.equal(decodeLog(event('transfer', [big, 2], [3])), undefined)
})
test('ERC1155 uses indexed endpoints, validates ABI offsets and bounds', () => {
  const single = decodeLog(event('single', [1, 2, 3], [4, 5]))
  assert.deepEqual(
    [single.from, single.to, single.token, single.value],
    [addr(2), addr(3), '4', '5'],
  )
  const batch = decodeLog(event('batch', [1, 2, 3], [64, 160, 2, 11, 12, 2, 33, 44]))
  assert.deepEqual(batch.items, [
    { token: '11', value: '33' },
    { token: '12', value: '44' },
  ])
  for (const data of [
    [64, 128, 2, 11, 12, 2, 33, 44],
    [64, 160, 2, 11, 12, 1, 33, 44],
    [64, 160, 2n ** 250n, 1],
  ])
    assert.equal(decodeLog(event('batch', [1, 2, 3], data)), undefined)
})
test('user operation may fail inside a successful transaction', () => {
  const e = decodeLog(event('operation', [2n ** 234n, 3, 4], [5, 0, 6, 7]))
  assert.equal(e.from, addr(3))
  assert.equal(e.to, addr(4))
  assert.equal(e.success, false)
  assert.equal(e.cost, '6')
})
test('exact execution fees, missing receipt data and separate blob costs', () => {
  const tx = { used: 21000, effectiveGasPrice: '0x5', baseFeePerGas: '0x3', type: '0x3' }
  assert.equal(fees(tx).total, null)
  assert.deepEqual(fees({ ...tx, blobGasUsed: '0x20000', blobGasPrice: '0x2' }), {
    burn: '63000',
    tip: '42000',
    blob: '262144',
    total: '367144',
  })
  assert.equal(fees({}), undefined)
})
test('block categories overlap, CSV only contains selected values and escapes formulas', () => {
  const rows = [
    { id: 'a', amount: '1000000000000000001', transfers: 3, operations: 1, selector: '=bad' },
    { id: 'omit', blobs: 1 },
  ]
  assert.deepEqual(
    groups('eth', rows).map((g) => g.ids.size),
    [1, 1, 1],
  )
  const csv = blockCSV('eth', { height: 2, id: 'x', timestamp: 0 }, rows.slice(0, 1))
  assert.match(csv, /1000000000000000001/)
  assert.match(csv, /'=bad/)
  assert.doesNotMatch(csv, /omit/)
})

test('net flow excludes approvals and intermediate accounts', () => {
  const logs = [
    event('transfer', [1, 2], [22]),
    event('transfer', [2, 3], [22]),
    event('approval', [3, 1], [50]),
    event('transfer', [3, 3], [2]),
  ]
  const deltas = tokenDeltas(logs.map((log) => ({ log, event: decodeLog(log) })))
  assert.deepEqual(
    deltas.map((a) => [a.address, a.changes[0].positive, a.changes[0].value]),
    [
      [addr(1), false, '22'],
      [addr(3), true, '22'],
    ],
  )
})
