import test from 'node:test'
import assert from 'node:assert/strict'
import { publicRelay } from '../src/relayBase.mjs'

test('hosted relay uses an HTTPS origin and local builds keep the existing proxy', () => {
  assert.equal(publicRelay(), '/relay')
  assert.equal(publicRelay('https://relay.example/'), 'https://relay.example')
  for (const value of [
    'https://key@relay.example',
    'https://relay.example/key',
    'https://relay.example?token=private',
    'http://relay.example',
    '//bad.example',
  ])
    assert.throws(() => publicRelay(value))
})
