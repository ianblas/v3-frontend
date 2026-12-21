import test from 'node:test'
import assert from 'node:assert/strict'
import { mountHook } from '../src/mods/lifecycle.mjs'

test('cleanup runs once even if a mod throws', () => {
  const errors = []
  const stop = mountHook(
    () => () => {
      throw Error('cleanup')
    },
    assert.fail,
    (e) => errors.push(e.message),
  )
  stop()
  stop()
  assert.deepEqual(errors, ['cleanup'])
})

test('failed starts report errors only while the mod is active', async () => {
  const errors = []
  const start = (fn) => mountHook(fn, (e) => errors.push(e.message), assert.fail)
  start(() => {
    throw Error('sync')
  })
  start(async () => {
    throw Error('async')
  })
  start(async () => {
    throw Error('retired')
  })()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(errors, ['sync', 'async'])
})

test('late async cleanup is awaited and its rejection is contained', async () => {
  const errors = []
  const stop = mountHook(
    async () => async () => {
      throw Error('late')
    },
    assert.fail,
    (e) => errors.push(e.message),
  )
  stop()
  await new Promise((resolve) => setImmediate(resolve))
  stop()
  assert.deepEqual(errors, ['late'])
})
