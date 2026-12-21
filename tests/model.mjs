import { test } from 'node:test'
import assert from 'node:assert/strict'
import { state, scenario, compatible } from '../src/model.mjs'
for (const chain of ['eth', 'btc']) {
  test(chain + ' has a unique stable fixture roster', () => {
    const rows = scenario(chain)
    assert(compatible(rows, chain))
    assert.equal(new Set(rows.map((r) => r.id)).size, 120)
    assert(!compatible(rows.reverse(), chain))
  })
  test(chain + ' boarding and departure never skip an identity', () => {
    let prev = state(chain, 0)
    for (let i = 1; i < 5000; i++) {
      const next = state(chain, i / 20)
      assert(next.first === prev.first || next.first === prev.first + 1)
      if (next.height !== prev.height) assert.equal(prev.boarded, prev.capacity)
      prev = next
    }
  })
}
