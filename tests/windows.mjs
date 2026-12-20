import test from 'node:test'
import assert from 'node:assert/strict'
import { fitWindow, dragWindow, coversMarker } from '../src/windowBounds.mjs'
const panel = { x: 180, y: 115, w: 450, h: 540 }
test('inspector stays reachable after dragging, rotating or restoring on a phone', () => {
  assert.deepEqual(dragWindow(panel, '', -999, 999, 1200, 800), { x: 6, y: 254, w: 450, h: 540 })
  assert.deepEqual(fitWindow(panel, 320, 480), { x: 6, y: 6, w: 308, h: 468 })
})
test('every resize handle respects viewport, minimum size and opposite edge', () => {
  for (const [width, height] of [
    [1200, 800],
    [375, 700],
    [320, 190],
  ]) {
    const r = fitWindow(panel, width, height)
    for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      for (const dx of [-1200, 32, 1200])
        for (const dy of [-800, -32, 800]) {
          const p = dragWindow(r, edge, dx, dy, width, height)
          assert.deepEqual(p, fitWindow(p, width, height))
          if (edge.includes('w')) assert.equal(p.x + p.w, r.x + r.w)
          else assert.equal(p.x, r.x)
          if (edge.includes('n')) assert.equal(p.y + p.h, r.y + r.h)
          else assert.equal(p.y, r.y)
        }
    }
  }
})

test('a portrait preview only fades windows that overlap its marker or arrow', () => {
  const rect = { x: 200, y: 100, w: 320, h: 250 }
  const marker = { x: 300, y: 200, radius: 24 }
  assert.equal(coversMarker(rect, marker), true)
  assert.equal(coversMarker(rect, { ...marker, radius: 0 }), false)
  assert.equal(coversMarker(rect, { ...marker, x: 175 }), false)
  assert.equal(coversMarker(rect, { ...marker, x: 540 }), true)
  assert.equal(coversMarker(rect, { ...marker, y: 390 }), true)
  assert.equal(coversMarker(rect, { ...marker, y: 410 }), false)
})
