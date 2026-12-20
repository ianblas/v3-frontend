import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addressFor, blockHeight, hashFor, localMatches, isRequestedBlock } from '../src/search.mjs'
import { windowTarget } from '../src/workspace.mjs'

test('address parsing and restored windows preserve base58 case and network ambiguity', () => {
  const mixed = '3' + 'Ga'.repeat(16)
  for (const c of ['ltc', 'btc']) {
    assert.equal(addressFor(c, mixed), mixed)
    assert.equal(windowTarget(c + ':address:' + mixed).address, mixed)
  }
  assert.equal(addressFor('eth', 'A'.repeat(40)), '0x' + 'a'.repeat(40))
  assert.equal(addressFor('btc', 'bc1Q' + 'p'.repeat(20)), '')
  assert.equal(addressFor('btc', 'L' + 'a'.repeat(33)), '')
  assert.equal(addressFor('ltc', 'LTC1' + 'Q'.repeat(26)), 'ltc1' + 'q'.repeat(26))
  assert.equal(addressFor('btc', '1' + '0'.repeat(32)), '')
})
test('typed queries normalize heights and hashes and never accept an unrelated block', () => {
  const hash = 'ab'.repeat(32),
    row = { id: 'c'.repeat(64) }
  const block = { id: hash, height: 900000, limit: 4000000, rows: [row] }
  assert.equal(hashFor('eth', hash.toUpperCase()), '0x' + hash)
  assert.equal(hashFor('btc', '0x' + hash), '')
  assert.equal(blockHeight('#900,000'), 900000)
  for (const input of ['1,00', '-1', '4294967296', '9.6', ''])
    assert.equal(blockHeight(input), undefined)
  for (const ref of ['900000', hash]) assert.ok(isRequestedBlock('btc', ref, block))
  for (const ref of ['900001', row.id]) assert.equal(isRequestedBlock('btc', ref, block), false)
  assert.equal(isRequestedBlock('btc', hash, { ...block, rows: [row, row] }), false)
  assert.equal(isRequestedBlock('eth', hash, block), false)
  const hits = localMatches('btc', 'cccccc', [block], { ids: [row.id] }, [row.id], {})
  assert.equal(hits.length, 1)
  assert.equal(hits[0].block, block)
})
