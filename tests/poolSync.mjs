import test from 'node:test'
import assert from 'node:assert/strict'
import { reducePacket, unpackPool } from '../src/poolSync.mjs'
import { bitcoinForecast } from '../src/bitcoinPacking.mjs'

test('worker deltas preserve full inventory, order, arrivals and old snapshots', () => {
  const ids = Array.from({ length: 110000 }, (_, i) => String(i))
  const { next: first } = reducePacket(
    null,
    { at: 1, ids, total: ids.length },
    'btc',
    undefined,
    1000,
  )
  const { next, message } = reducePacket(
    first,
    {
      at: 2,
      base: 1,
      removed: ['0', '100', '109999', 'absent'],
      ids: ['100', '7', 'new'],
      total: ids.length - 1,
    },
    'btc',
    undefined,
    2000,
  )
  assert.deepEqual(message.pool.ids, ['100', 'new'])
  const copy = unpackPool(first, structuredClone(message))
  assert.deepEqual(copy, next)
  assert.deepEqual(first.ids, ids)
  assert.equal(copy.observations.at(-1).n, 1)
  assert.throws(() => unpackPool(copy, message))
  assert.throws(() => reducePacket(copy, { base: 2, at: 3, total: 1 }, 'btc', undefined, 3000))
})

test('projection-only changes reuse IDs, full resets replace them', () => {
  const { next: first } = reducePacket(
    null,
    { at: 1, ids: ['a', 'b'], total: 2 },
    'ltc',
    undefined,
    1,
  )
  const { message } = reducePacket(
    first,
    { base: 1, at: 2, total: 2, projected: 1, pending: [{ id: 'a', fee: 1 }] },
    'ltc',
    undefined,
    2,
  )
  const copy = unpackPool(first, structuredClone(message))
  assert.equal(copy.ids, first.ids)
  assert.equal(copy.rows[0].id, 'a')
  const reset = reducePacket(copy, { at: 3, ids: ['c'], total: 1 }, 'ltc', undefined, 3)
  assert.deepEqual(unpackPool(copy, reset.message).ids, ['c'])
})

test('worker retains Ethereum source validation and cursor checks', () => {
  const source = { id: 'demo', name: 'Demo' }
  const { next: first } = reducePacket(null, { source: 'demo', at: 1, total: 0 }, 'eth', source, 1)
  assert.throws(() =>
    reducePacket(first, { source: 'other', base: 1, at: 2, total: 0 }, 'eth', source, 2),
  )
  assert.throws(() =>
    reducePacket(first, { source: 'demo', base: 4, at: 5, total: 0 }, 'eth', source, 2),
  )
})

import { reconcilePool } from '../src/projections.mjs'

test('a complete Bitcoin feed with sender fields is never nonce-filtered', () => {
  const ids = ['a'.repeat(64), 'b'.repeat(64)]
  const pending = ids.map((id) => ({ id, from: 'same', fee: 2, vsize: 200 }))
  const packet = { at: 1, total: 2, ids, pending, detailed: 2 }
  const { next } = reducePacket(null, packet, 'btc', undefined, 1)
  const blocks = [{ rows: [{ from: 'same', id: 'previous' }] }]
  const same = reconcilePool(next, blocks).result
  assert.equal(same, next)
  assert.deepEqual(bitcoinForecast(same)[0].ids, ids)
  const mined = reconcilePool(next, [{ rows: [pending[0]] }]).result
  assert.equal(mined.plan, undefined)
  assert.deepEqual(bitcoinForecast(mined)[0].ids, [ids[1]])
})

test('recent block filter rechecks added IDs, filtered bases, new heads and reorgs', () => {
  const blocks = [{ rows: [{ id: 'b' }] }]
  const pool = (at, ids) => ({
    at,
    ids,
    rows: ids.map((id) => ({ id })),
    delta: { base: at - 1, appended: 1 },
  })
  let state = reconcilePool(pool(1, ['a']), blocks)
  state = reconcilePool(pool(2, ['a', 'b']), blocks, state)
  assert.deepEqual(state.result.ids, ['a'])
  state = reconcilePool(pool(3, ['b', 'c']), blocks, state)
  assert.deepEqual(state.result.ids, ['c'])
  state = reconcilePool(state.raw, [], state)
  assert.deepEqual(state.result.ids, ['b', 'c'])
  state = reconcilePool(pool(4, ['b', 'c', 'd']), blocks, state)
  assert.deepEqual(state.result.ids, ['c', 'd'])
  state = reconcilePool(pool(5, ['c', 'd', 'e']), blocks, state)
  assert.equal(state.result, state.raw)
  state = reconcilePool(pool(7, ['b', 'c', 'd', 'f']), blocks, state)
  assert.deepEqual(state.result.ids, ['c', 'd', 'f'])
})

import { gasBuses } from '../src/projections.mjs'
import { seating } from '../src/seating.mjs'
test('late ETH snapshots cannot put consumed nonces back on the sidewalk or into projections', () => {
  const rows = [2, 3, 4, 6].map((n) => ({
    id: String(n),
    from: 'A',
    nonce: n,
    accountNonce: 2,
    gas: 21000,
    fee: 10 + n,
  }))
  const raw = { rows, ids: rows.map((r) => r.id) }
  const block = {
    limit: 100000,
    used: 0,
    rows: [{ from: 'a', nonce: 3, id: 'other', execution: 'Reverted' }],
  }
  const { result } = reconcilePool(raw, [block])
  assert.deepEqual(result.ids, ['4', '6'])
  assert.equal(result.rows[0].accountNonce, 4)
  assert.equal(raw.rows[2].accountNonce, 2)
  const buses = gasBuses(result.rows, block)
  assert.deepEqual(buses[0].ids, ['4'])
  assert.deepEqual(
    seating(result, buses, 'eth').waiting.map((t) => t.id),
    ['6'],
  )
  assert.equal(gasBuses([rows[3]], block).length, 0)
  assert.deepEqual(reconcilePool(raw, []).result.ids, raw.ids)
})
test('nonce zero omitted on the wire is consumed, even under a different hash', () => {
  const raw = { rows: [{ id: 'a', from: 'f' }], ids: ['a'] }
  assert.equal(
    reconcilePool(raw, [{ rows: [{ id: 'replacement', from: 'F' }] }]).result.ids.length,
    0,
  )
})
test('a verified lookup retires a waiting sender immediately and conflicting history clears the evidence', () => {
  const row = { id: 'tx', from: 'a', nonce: 1 }
  const pool = { ids: ['lower', 'tx'], rows: [{ id: 'lower', from: 'a' }, row] }
  const blocks = []
  const before = reconcilePool(pool, blocks)
  const lookups = [{ row, height: 10, hash: 'first' }]
  const confirmed = reconcilePool(pool, blocks, before, lookups)
  assert.equal(confirmed.result.ids.length, 0)
  assert.equal(
    reconcilePool(pool, [{ height: 10, id: 'fork', rows: [] }], confirmed, lookups).result,
    pool,
  )
})

test('Bitcoin packing survives worker deltas, including a reused row and a filtered confirmation', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((s) => s.repeat(64))
  const tx = (id, fee) => ({ id, fee, vsize: 499000 })
  const packet = { at: 1, total: 3, ids: [a, b, c], pending: [tx(a, 3), tx(b, 4)], detailed: 2 }
  const first = reducePacket(null, packet, 'btc', undefined, 1).next
  const edit = { at: 2, base: 1, total: 3, ids: [c], pending: [tx(c, 6)], detailed: 3 }
  const { next, message } = reducePacket(first, edit, 'btc', undefined, 2)
  const copy = unpackPool(first, structuredClone(message))
  assert.deepEqual(copy, next)
  assert.equal(message.pool.rows.length, 1)
  assert.equal(copy.rows[1], first.rows[0])
  assert.deepEqual(
    copy.plan.map((block) => Array.from(block.positions, (i) => copy.rows[i].id)),
    [[c, b], [a]],
  )
  const filtered = reconcilePool(copy, [{ rows: [{ id: b }] }]).result
  assert.equal(filtered.plan, undefined)
  assert.deepEqual(
    filtered.rows.map((r) => r.id),
    [c, a],
  )
  for (const bad of [
    { parents: a },
    { parents: ['invalid'] },
    { fee: NaN },
    { vsize: 0 },
    { height: 1 },
  ]) {
    assert.throws(() =>
      reducePacket(first, { ...edit, pending: [{ ...tx(c, 6), ...bad }] }, 'btc', undefined, 2),
    )
  }
})

test('an ETH worker delta carries the new head even if the inventory is unchanged', () => {
  const headId = '0x' + 'b'.repeat(64)
  const { next } = reducePacket(
    null,
    { at: 1, headId: '0x' + 'a'.repeat(64), total: 0, checking: 2 },
    'eth',
    undefined,
    1000,
  )
  const { message } = reducePacket(
    next,
    { base: 1, at: 2, headId, total: 0, checking: 1 },
    'eth',
    undefined,
    2000,
  )
  const result = unpackPool(next, structuredClone(message))
  assert.equal(result.headId, headId)
  assert.equal(result.checking, 1)
  assert.equal(result.rows.length, 0)
  assert.equal(next.checking, 2)
})
