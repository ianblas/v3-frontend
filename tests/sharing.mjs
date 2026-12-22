import test from 'node:test'
import assert from 'node:assert/strict'
import { readShare, sharePath, readFocus, visualizerPath } from '../src/sharing.mjs'

const tx = 'ab'.repeat(32)
const mixed = '3' + 'Ga'.repeat(16)
test('block, transaction and address pages open the same chain and identifier in the street', () => {
  for (const chain of ['eth', 'btc', 'ltc']) {
    for (const kind of ['tx', 'address', 'block']) {
      const id =
        kind !== 'address'
          ? (chain === 'eth' ? '0x' : '') + tx
          : chain === 'eth'
            ? '0x' + 'a'.repeat(40)
            : mixed
      const path = sharePath(chain, kind, id)
      assert.equal(path, '/' + chain + '/' + kind + '/' + id)
      const item = readShare(path + '/')
      assert.deepEqual(item, { chain, kind, id })
      const focus = new URL(visualizerPath(item), 'https://host.test')
      assert.deepEqual(readFocus(focus), item)
    }
  }
  assert.equal(sharePath('eth', 'tx', tx.toUpperCase()), '/eth/tx/0x' + tx)
  assert.equal(sharePath('eth', 'address', 'A'.repeat(40)), '/eth/address/0x' + 'a'.repeat(40))
})
test('malformed shares never start a lookup or request an unsupported network', () => {
  for (const path of [
    '/bad/tx/' + tx,
    '/btc/tx/0x' + tx,
    '/eth/address/',
    '/eth/tx/a',
    '/btc/address/../',
    '/eth/tx/' + tx + '/extra',
    '/eth/tx/' + tx + '%2f',
  ]) {
    assert.equal(readShare(path), null)
  }
  for (const path of ['/v/eth-btc', '/v/eth', '/', '/other'])
    assert.equal(readShare(path), undefined)
  for (const path of [
    '/v/eth-btc?tx=' + tx,
    '/v/eth?tx=' + tx + '&address=' + mixed,
    '/v/btc?tx=' + tx + '&tx=' + tx,
    '/v/btc?address=oops',
  ]) {
    assert.equal(readFocus(new URL(path, 'https://host.test')), null)
  }
  assert.equal(sharePath('btc', 'address', mixed + '?foo=1#rule=bad'), '')
  assert.equal(sharePath('eth', 'block', 'invalid'), '')
})

test('Monero shares and street focus accept only public transaction and block hashes', () => {
  for (const kind of ['tx', 'block']) {
    const path = sharePath('xmr', kind, tx.toUpperCase())
    assert.equal(path, '/xmr/' + kind + '/' + tx)
    const item = readShare(path)
    assert.deepEqual(readFocus(new URL(visualizerPath(item), 'https://host.test')), item)
    assert.equal(sharePath('xmr', kind, '0x' + tx), '')
    assert.equal(sharePath('xmr', kind, '234'), '')
  }
  assert.equal(sharePath('xmr', 'address', tx), '')
})
