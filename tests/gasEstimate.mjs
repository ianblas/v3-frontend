import test from 'node:test'
import assert from 'node:assert/strict'
import { gasModel, gasForecaster, waitingLabel } from '../src/gasEstimate.mjs'
import { gasBuses, nextBase } from '../src/projections.mjs'
import { seating } from '../src/seating.mjs'
import { busMap } from '../src/busMap.mjs'
import { blockTooltip, transactionTooltip } from '../src/blockHover.mjs'
const call = (id, gas = 500000, fee = 15) => ({
  id,
  from: id,
  selector: '0x12345678',
  to: '0xabc',
  gas,
  fee,
})
const block = (rows, height = 10) => ({
  rows,
  id: 'B' + height,
  parent: 'B' + (height - 1),
  height,
  baseFee: 10,
  used: 500000,
  limit: 1000000,
})
const pool = (rows) => ({ rows, ids: rows.map((t) => t.id) })
const observed = [
  { ...call('old'), used: 49000 },
  { ...call('second'), used: 51000 },
]
test('recent matching receipts beat an inflated cap without changing the raw transaction', () => {
  const head = block([...observed, { ...call('different'), selector: '0x00000000', used: 470000 }])
  const history = [head]
  const raw = pool(Array.from({ length: 10 }, (_, i) => call('call' + i)))
  const project = gasForecaster()
  const view = project(raw, history, 10)
  assert.equal(project(raw, history, 10), view)
  assert.equal(raw.rows[0].estimatedGas, undefined)
  assert.equal(view.rows[0].gas, 500000)
  assert.equal(view.rows[0].estimatedGas, 50000)
  assert.equal(view.rows[0].gasSamples, 2)
  const [bus] = gasBuses(view.rows, head)
  assert.equal(bus.count, 10)
  assert.equal(bus.gas, 500000)
  assert.equal(bus.load, 0.5)
  const seats = seating(view, [bus], 'eth')
  const cells = busMap(bus.ids, seats.rows, true, (t) => t.fee)
  assert.equal(cells[0].size, 50000)
  assert.match(transactionTooltip('eth', view.rows[0], 11, false, '', 15, false), /50,000 est. gas/)
})
test('reserves starting gas, returns unused gas and fills the remaining room with a smaller call', () => {
  const rows = [
    { ...call('first', 900000, 20), estimatedGas: 700000 },
    { ...call('defer', 500000, 16), estimatedGas: 50000 },
    call('fits', 21000, 15),
  ]
  const buses = gasBuses(rows, block([]))
  assert.deepEqual(
    buses.map((b) => b.ids),
    [['first', 'fits'], ['defer']],
  )
  assert.equal(buses[0].gas, 721000)
  assert.equal(buses[1].gas, 50000)
})
test('previous broad usage ratios cannot leak across a reorg or a missing parent', () => {
  const estimate = gasModel([block([]), block(observed, 9)])
  assert.equal(estimate(call('a')).estimatedGas, 50000)
  for (const old of [block(observed, 8), { ...block(observed, 9), id: 'other' }])
    assert.equal(gasModel([block([]), old])(call('a')).estimatedGas, 500000)
  const missing = gasModel([block([{ ...call('old'), used: 900000 }, call('none')])])
  assert.equal(missing(call('a')).gasSamples, 0)
  assert.equal(estimate(call('tiny', 21000)).estimatedGas, 21000)
})
test('a quiet block unlocks consecutive nonces together without jumping a blocked sender head', () => {
  const raw = pool([
    { ...call('a', 21000, 200), from: 'sender', nonce: 4, accountNonce: 4, cap: 9 },
    { ...call('b', 21000, 300), from: 'sender', nonce: 5, accountNonce: 4 },
    call('allowed', 21000, 12),
    call('cheaper', 21000, 3),
    call('closer', 21000, 9.8),
    call('too-big', 1100000, 17),
  ])
  const head = block([]),
    forecast = gasForecaster()
  const view = forecast(raw, [head], 10)
  const buses = gasBuses(view.rows, head)
  assert.deepEqual(
    buses.slice(0, 2).map((b) => b.ids),
    [['allowed'], ['closer', 'a', 'b']],
  )
  assert.equal(buses[1].base, nextBase(10, 21000, head.limit))
  assert.deepEqual(buses.at(-1).ids, ['cheaper'])
  assert.ok(buses.at(-1).base <= 3 && buses.at(-2).base > 3)
  assert.ok(buses.slice(2, -1).every((b) => b.count === 0 && b.load === 0))
  assert.deepEqual(view.waiting, { fee: 3, nonce: 1, limit: 1 })
  assert.equal(waitingLabel(view.rows[1]), 'Waiting for earlier nonce')
  assert.deepEqual(
    seating(view, buses, 'eth').waiting.map((t) => t.id),
    ['too-big'],
  )
  const queue = seating(view, buses.slice(0, 1), 'eth').waiting.map((t) => t.id)
  assert.ok(queue.indexOf('closer') < queue.indexOf('cheaper'))
  const cheaper = { ...head, baseFee: 9 }
  const updated = forecast(raw, [cheaper], 9)
  assert.deepEqual(updated.waiting, { fee: 1, nonce: 0, limit: 1 })
  assert.deepEqual(gasBuses(updated.rows, cheaper)[0].ids, ['allowed', 'closer', 'a', 'b'])
  assert.equal(view.rows[0].waitReason, 'fee')
  assert.equal(nextBase(0.000000001, 500001, 1000000), 0.000000002)
})
test('warm relay receipts seed fresh pages without becoming block history', () => {
  const initial = { ...block([], 9), gasHistory: [block(observed, 8)] }
  const pending = call('a')
  assert.equal(gasModel([initial])(pending).estimatedGas, 50000)
  assert.equal(gasModel([block([]), initial])(pending).estimatedGas, 50000)
  assert.equal(initial.rows.length, 0)
  assert.equal(
    gasModel([{ ...initial, gasHistory: [{ ...block(observed, 8), id: 'orphan' }] }])(pending)
      .estimatedGas,
    500000,
  )
  assert.equal(gasModel([{ ...initial, gasHistory: null }])(pending).gasSamples, 0)
})
test('empty blocks preserve height and unlock at fee equality without inventing missing nonces', () => {
  const head = block([])
  const cap = nextBase(nextBase(10, 0, head.limit), 0, head.limit)
  const rows = [
    { ...call('later', 21000, 99), cap },
    { ...call('gap', 21000, 100), nonce: 4, accountNonce: 3 },
    call('unreachable', 21000, 0),
  ]
  const buses = gasBuses(rows, head)
  assert.deepEqual(
    buses.map((b) => b.ids),
    [[], [], ['later']],
  )
  assert.deepEqual(
    buses.map((b) => b.base),
    [10, 8.75, cap],
  )
  assert.deepEqual(gasBuses(rows, head, 2), [])
  assert.deepEqual(gasBuses(rows.slice(1), head), [])
  const live = { projections: buses, block: head }
  assert.match(
    blockTooltip('eth', 0, { live, index: 1 }),
    /#12\nNo eligible transactions · 8.75 gwei/,
  )
  assert.equal(seating(pool(rows), buses, 'eth').assignments.get('later'), 2)
  const missing = { ...call('missing', 21000, 12), from: 'gap', nonce: 3, accountNonce: 3 }
  assert.deepEqual(gasBuses([...rows, missing], head)[0].ids, ['missing', 'gap'])
})
