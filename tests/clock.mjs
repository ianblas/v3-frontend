import test from 'node:test'
import assert from 'node:assert/strict'
import { wallClock } from '../src/clock.mjs'

test('shared wall clock ticks once a second, resumes on visibility and stops on final unsubscribe', () => {
  const doc = new EventTarget()
  let now = 1240
  const timers = new Map()
  const clock = wallClock({
    document: doc,
    Date: { now: () => now },
    setTimeout(fn, delay) {
      timers.set(fn, delay)
      return fn
    },
    clearTimeout(key) {
      timers.delete(key)
    },
  })
  const a = [],
    b = []
  const stopA = clock.subscribe((t) => a.push(t))
  const stopB = clock.subscribe((t) => b.push(t))
  assert.deepEqual([...timers.values()], [760])
  now = 2000
  ;[...timers.keys()][0]()
  assert.deepEqual(a, [1240, 2000])
  assert.deepEqual(b, a)
  stopA()
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(timers.size, 0)
  now = 50037
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(b.at(-1), now)
  assert.equal(a.at(-1), 2000)
  assert.deepEqual([...timers.values()], [963])
  stopB()
  assert.equal(timers.size, 0)
})
