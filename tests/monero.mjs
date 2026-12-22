import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMonero } from '../src/moneroWire.mjs'
import { snapshot } from '../src/mods/streets.ts'
import { marketIndex } from '../src/market.mjs'
import { localMatches } from '../src/search.mjs'
import { siteMeta } from '../src/site/metadata.mjs'

const network = { symbol: 'xmr', name: 'Monero' }
const row = (id, fee = 20) => ({ id, fee, size: 1500, paid: '0.00003 XMR' })
const a = row('a'.repeat(64)),
  b = row('b'.repeat(64), 60)
const block = {
  id: 'head',
  parent: 'prev',
  height: 5,
  timestamp: 1700000000,
  used: 1500,
  limit: 2500,
  rows: [],
}
const packet = { at: 1, block, pending: [a] }
test('Monero deltas preserve identities, recover on a new tip and reject gaps', () => {
  const delta = { at: 2, base: 1, removed: [a.id], added: [b] }
  const next = applyMonero(packet, delta)
  assert.deepEqual(next.pending, [b])
  assert.deepEqual(packet.pending, [a])
  assert.throws(() => applyMonero(next, delta))
  assert.throws(() => applyMonero(undefined, delta))
  assert.throws(() => applyMonero(packet, { ...delta, removed: [b.id] }))
  assert.deepEqual(applyMonero(next, { ...packet, at: 3, pending: null }).pending, null)
})
test('XMR uses public fees, anonymous origins and a dynamic capacity, with no confirmed duplicates', () => {
  const first = snapshot(network, { block, pending: [a, b] })
  assert.equal(marketIndex('xmr', [])(a), -1)
  assert.deepEqual(
    first.live.buses.map((bus) => bus.ids),
    [[b.id], [a.id]],
  )
  const confirmed = { ...block, id: 'next', parent: block.id, height: 6, rows: [b], limit: 5000 }
  const feed = snapshot(network, { block: confirmed, pending: [a, b] }, first.archive)
  assert.deepEqual(feed.live.pool.ids, [a.id])
  assert.equal(feed.live.buses[0].load, 0.3)
  assert.equal(localMatches('xmr', b.id, feed.archive, feed.live.pool, [], {})[0].block.id, 'next')
  assert.equal(siteMeta('/v/xmr').path, '/v/xmr')
  assert.equal(siteMeta('/v/eth-xmr').missing, undefined)
})

test('Monero enriches a streamed row once and clears it at confirmation', () => {
  const enriched = { ...a, payment: 'Encrypted · 0123456789abcdef' }
  const updated = applyMonero(packet, { at: 2, base: 1, removed: [a.id], added: [enriched] })
  assert.deepEqual(updated.pending, [enriched])
  const confirmed = { ...block, id: 'next', parent: block.id, height: 6, rows: [enriched] }
  const next = applyMonero(updated, { at: 3, block: confirmed, pending: [] })
  assert.equal(snapshot(network, next).live.pool.ids.length, 0)
  assert.equal(snapshot(network, { ...next, pending: null }).live, undefined)
})

test('Monero workspaces restore charts and keep transaction and block windows distinct', async () => {
  const { loadWorkspace } = await import('../src/workspace.mjs')
  const keys = [
    'network:xmr~data/TPS',
    'network:xmr~tx/' + a.id,
    'network:xmr~height/123',
    'network:xmr~block/' + a.id,
    'xmr:data:New_pending~s',
  ]
  const saved = loadWorkspace(() => JSON.stringify({ windows: keys.map((key) => ({ key })) }))
  assert.deepEqual(
    saved.windows.map((w) => w.key),
    ['xmr:data:Confirmed_TPS', ...keys.slice(1)],
  )
  assert.equal(saved.windows[0].target.data, 'Confirmed_TPS')
})

test('Isabella uses native poses, themed seats and alpha hit masks without loading image files', async () => {
  const { traits, gaits, isabella, drawPassenger, passengerPixel } =
    await import('../src/passengerV3.mjs')
  assert.deepEqual(gaits[traits(isabella).gait], [1, 1, 1])
  function draw(frame, matrix = false, size = 64) {
    const data = new Uint8ClampedArray(size * size * 4)
    drawPassenger(data, isabella, frame, matrix, size, 0, 0, size)
    assert.ok(data.some((v) => v))
    assert.ok(passengerPixel(isabella, frame, 0.5, 0.5))
    assert.equal(passengerPixel(isabella, frame, 0, 0), false)
    return data
  }
  assert.notDeepEqual(draw(0), draw(3))
  assert.notDeepEqual(draw(6), draw(7))
  assert.notDeepEqual(draw(0, false, 12), draw(0, true, 12))
})
