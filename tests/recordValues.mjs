import test from 'node:test'
import assert from 'node:assert/strict'
import { currentUSD, confirmationCount, executionBurn } from '../src/recordValues.mjs'
import { windowTarget } from '../src/workspace.mjs'
test('shared pages and inspectors only show current USD estimates from fresh quotes', () => {
  const quote = { current_price: 2500, last_updated: '2026-01-01T00:00:00Z' }
  const now = Date.parse(quote.last_updated)
  assert.equal(currentUSD('1000000000000000000', 'eth', quote, now), '$2,500.00')
  assert.equal(currentUSD('10000000', 'ltc', quote, now), '$250.00')
  assert.equal(currentUSD('1', 'btc', quote, now), '<$0.01')
  assert.equal(currentUSD('0', 'btc', quote, now), '$0.00')
  assert.equal(currentUSD('1', 'btc', quote, now + 900000), '')
  assert.equal(currentUSD('1', 'eth', undefined, now), '')
})
test('confirmation count starts at inclusion and excludes conflicts or missing heads', () => {
  assert.equal(confirmationCount(0, 'a', 0, 'a'), 1)
  assert.equal(confirmationCount(5, 'a', 5, 'b'), 0)
  assert.equal(confirmationCount(6, 'a', 5, 'b'), 0)
  assert.equal(confirmationCount(6, 'a', undefined), 0)
  assert.equal(confirmationCount(undefined, undefined, 10), 0)
  assert.equal(confirmationCount(6, 'a', 8, 'b'), 3)
})
test('overview preserves exact base fee burn and restores from the taskbar', () => {
  assert.equal(executionBurn(1.000000001, 30000000), '30000000030000000')
  assert.equal(executionBurn(0, 0), '0')
  assert.equal(executionBurn(undefined, 123), undefined)
  assert.equal(windowTarget('eth:block:abcd:Overview').tab, 'Overview')
})
