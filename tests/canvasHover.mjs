import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canvasHover } from '../src/canvasHover.mjs'

test('only the top canvas receives Pixi moves, including across captured drags and blur', () => {
  const root = new EventTarget()
  root.PointerEvent = class extends Event {
    constructor(type, props) {
      super(type)
      Object.assign(this, props)
    }
  }
  const left = new EventTarget(),
    right = new EventTarget(),
    overlay = new EventTarget()
  const a = { move: true },
    b = { move: true }
  const dispose = canvasHover(left, a, root)
  const cleanup = canvasHover(right, b, root)
  const move = (target) => {
    const event = new root.PointerEvent('pointermove', { pointerType: 'mouse', pointerId: 1 })
    Object.defineProperty(event, 'target', { value: target })
    root.dispatchEvent(event)
    return [a.move, b.move]
  }
  assert.deepEqual(move(left), [true, false])
  left.dispatchEvent(new Event('pointerleave'))
  assert.equal(a.move, false)
  assert.deepEqual(move(overlay), [false, false])
  assert.deepEqual(move(right), [false, true])
  let cleared
  right.addEventListener('pointerleave', (e) => (cleared = e.pointerId))
  root.dispatchEvent(new Event('blur'))
  assert.equal(cleared, 1)
  assert.equal(b.move, false)
  dispose()
  cleanup()
  assert.deepEqual(move(overlay), [true, true])
})
