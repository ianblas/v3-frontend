import assert from 'node:assert/strict'
import test from 'node:test'
import { poolContinuity } from '../src/poolContinuity.mjs'

test('BTC preserves the last street through a short outage and expires once', () => {
  const seen = []
  const timers = new Set()
  const clock = {
    setTimeout(f, ms) { assert.equal(ms, 60000); timers.add(f); return f },
    clearTimeout(f) { timers.delete(f) },
  }
  const display = poolContinuity('btc', p => seen.push(p), clock)
  const pool = { rows: [{}], stream: true }
  display.accept(pool)
  display.lost()
  display.lost()
  assert.equal(timers.size, 1)
  assert.equal(seen.length, 2)
  assert.equal(seen[1].rows, pool.rows)
  assert.equal(seen[1].stream, false)
  assert.equal(seen[1].reconnecting, true)
  display.accept(pool)
  assert.equal(timers.size, 0)
  display.lost()
  Array.from(timers)[0]()
  assert.equal(seen.at(-1), null)
  display.accept(pool)
  display.lost()
  display.clear()
  assert.equal(timers.size, 0)
})
test('ETH failure or an initial BTC outage has no stale fallback', () => {
  for (const c of ['eth', 'btc']) {
    const seen = []
    const display = poolContinuity(c, p => seen.push(p))
    if (c === 'eth') display.accept({stream:true})
    display.lost()
    assert.equal(seen.at(-1), null)
  }
})
