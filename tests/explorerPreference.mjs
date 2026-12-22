import { test } from 'node:test'
import assert from 'node:assert/strict'
import { get } from 'svelte/store'
import { explorer, explorerLink, recordLink, chooseExplorer } from '../src/explorerPreference.mjs'

test('TxStreet is the default and switching preserves chain and hash', () => {
  const id = 'ab'.repeat(32)
  assert.equal(get(explorer)('eth', 'block', '0x' + id, 99), '/eth/block/0x' + id)
  chooseExplorer(false)
  assert.equal(get(explorer)('eth', 'block', '0x' + id, 99), 'https://etherscan.io/block/99')
  for (const [chain, host] of [
    ['eth', 'etherscan.io'],
    ['btc', 'mempool.space'],
    ['ltc', 'litecoinspace.org'],
    ['xmr', 'xmrchain.net'],
  ]) {
    const hash = chain === 'eth' ? '0x' + id : id
    for (const kind of ['tx', 'block']) {
      assert.equal(
        explorerLink(false, chain, kind, hash),
        'https://' + host + '/' + kind + '/' + hash,
      )
      assert.equal(explorerLink(true, chain, kind, hash), '/' + chain + '/' + kind + '/' + hash)
    }
  }
  chooseExplorer(true)
  assert.equal(get(explorer)('eth', 'block', '0x' + id, 99), '/eth/block/0x' + id)
  const account = '0x' + 'a'.repeat(40)
  assert.equal(get(explorer)('eth', 'address', account), '/eth/address/' + account)
  chooseExplorer(false)
  assert.equal(get(explorer)('eth', 'address', account), 'https://etherscan.io/address/' + account)
})

test('only an explicit external preference opts out after reload', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  for (const value of [null, 'txstreet', 'external', 'invalid']) {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (key) => (key === 'txstreet.explorer' ? value : null) },
    })
    const { useTxStreet } = await import('../src/explorerPreference.mjs?case=' + value)
    assert.equal(get(useTxStreet), value !== 'external')
  }
})

test('record clicks only open an inspector for plain clicks on TxStreet paths', () => {
  let inspections = 0
  const inspect = () => inspections++
  for (const chain of ['btc', 'eth', 'ltc']) {
    const hash = (chain === 'eth' ? '0x' : '') + '12'.repeat(32)
    const link = recordLink(explorerLink(false, chain, 'tx', hash), inspect)
    assert.equal(link.target, '_blank')
    assert.equal(link.onclick, undefined)
    const local = recordLink(explorerLink(true, chain, 'tx', hash), inspect)
    local.onclick({ button: 0, preventDefault() {} })
    local.onclick({ button: 0, ctrlKey: true })
    local.onclick({ button: 1 })
  }
  assert.equal(inspections, 3)
})
