import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { coreKeys } from '../src/mods/services.mjs'
import { creatorGuide } from '../scripts/guide.mjs'
import { createMod } from '../scripts/new-mod.mjs'
test('the guide covers the versioned services', () => {
  const doc = creatorGuide()
  assert.ok(doc.includes('## Building mods that work together'))
  assert.ok(doc.includes('## Relay protocol'))
  for (const key of coreKeys) assert.ok(doc.includes('`' + key + '`'), key)
})
test('mod starters generate usable files and refuse collisions and invalid paths', () => {
  const root = mkdtempSync(join(tmpdir(), 'txstreet-starter-'))
  const defaultMod = createMod('storm', undefined, root)
  assert.match(readFileSync(join(defaultMod, 'index.ts'), 'utf8'), /layer\(/)
  assert.throws(() => createMod('my-friend', 'visual', root))
  for (const id of ['storm', '../oops', 'BAD']) assert.throws(() => createMod(id, 'layer', root))
  for (const type of ['tool', 'layer']) {
    const folder = createMod('new-' + type, type, root)
    assert.match(readFileSync(join(folder, 'index.ts'), 'utf8'), /defineMod/)
    assert.throws(() => createMod('new-' + type, type, root))
  }
})

import { validateNeeds, changes } from '../src/mods/services.mjs'
import { conflicts } from '../src/mods/manifest.mjs'
import {
  browserInstructions,
  codePrompt,
  repairPrompt,
  assistants,
  launchURL,
} from '../src/mods/prompts.mjs'
import { fracture, kick, fall, launch } from '../extensions/destruction/physics.mjs'

test('resource ownership and the renderer handshake are symmetric and code only', () => {
  const effect = { code: ['layer'], exclusive: ['street.pointer'] }
  const renderer = { provides: ['txstreet.lane@1'] }
  const compatible = { ...renderer, code: ['scene@1'] }
  for (const other of [renderer, { exclusive: ['street.pointer'] }]) {
    assert.equal(conflicts(effect, other).length, 1)
    assert.deepEqual(conflicts(effect, other), conflicts(other, effect))
  }
  assert.deepEqual(conflicts(effect, compatible), [])
  assert.deepEqual(conflicts(effect, { code: ['theme'] }), [])
  assert.throws(() => validateNeeds({ exclusive: ['capture'] }))
  assert.throws(() => validateNeeds({ optional: ['foo.bar@1'], requires: ['foo.bar@1'] }))
  validateNeeds({ optional: ['foo.bar@1'], exclusive: ['street.pointer'] })
})
test('switching one feed reports transitive impact, resumption and optional fallback', () => {
  const provider = { name: 'One', id: 'a', provides: ['acme.tips@1'] }
  const chart = { name: 'Chart', id: 'b', provides: ['acme.chart@1'], requires: ['acme.tips@1'] }
  const widget = { name: 'Widget', id: 'c', requires: ['acme.chart@1'] }
  const hints = { name: 'Hints', id: 'd', optional: ['acme.tips@1'] }
  const before = [provider, chart, widget, hints]
  const after = [{ ...provider, provides: ['acme.tips@2'] }, chart, widget, hints]
  const result = changes(before, after)
  assert.deepEqual(
    result.lost.map((row) => row.name),
    ['Chart', 'Widget'],
  )
  assert.deepEqual(result.fallbacks, [{ name: 'Hints', service: 'acme.tips@1' }])
  assert.deepEqual(changes(after, before).resumed, ['Chart', 'Widget'])
  assert.equal(changes(before, [{ ...provider, id: 'z' }, chart, widget, hints]).lost.length, 0)
  const engine = {
    id: 'engine',
    name: 'Engine',
    provides: ['txstreet.forecast@1', 'txstreet.pool@1'],
  }
  const policy = { id: 'policy', name: 'Policy', code: ['rank'], provider: {} }
  assert.equal(changes([engine], [engine, policy]).warnings.length, 2)
  assert.equal(changes([engine, policy], [engine, policy]).warnings.length, 0)
})
test('the site, guide, repair flow and assistant buttons use the same portable prompt', () => {
  const guide = creatorGuide()
  assert.ok(guide.includes(browserInstructions))
  assert.ok(guide.includes('export type SceneFrame'))
  const idea = 'Paint & play #1 🔥'
  const remix = codePrompt(idea, 'destruction')
  assert.match(remix, /extensions\/destruction/)
  const fresh = codePrompt(idea, '')
  assert.ok(fresh.indexOf(idea) < fresh.indexOf(browserInstructions))
  assert.match(fresh, /export default defineMod/)
  assert.match(fresh, /one complete TypeScript code block/)
  assert.ok(fresh.length < 600)
  assert.ok(!fresh.includes('```'))
  const repair = repairPrompt('example error')
  assert.match(repair, /example error/)
  for (const prompt of [fresh, remix, repair]) assert.ok(prompt.endsWith(browserInstructions))
  for (const assistant of assistants) {
    for (const prompt of [fresh, remix]) {
      const link = new URL(launchURL(assistant, prompt))
      assert.equal(link.searchParams.get('q'), assistant.name === 'Gemini' ? null : prompt)
    }
    assert.equal(launchURL(assistant, 'a'.repeat(2500)), assistant.url)
  }
})
test('irregular fragments cover all the original painted area', () => {
  for (const [w, h, c, r] of [
    [104, 286, 3, 8],
    [100, 90, 4, 3],
  ]) {
    const parts = fracture(w, h, c, r, () => 0.37)
    const area = parts.reduce(
      (total, { points }) =>
        total +
        points.reduce((sum, a, i) => {
          const b = points[(i + 1) % points.length]
          return sum + (a.x * b.y - a.y * b.x) / 2
        }, 0),
      0,
    )
    assert.ok(Math.abs(area - w * h) < 1e-6)
  }
})
const bounds = { left: -500, right: 700, top: 100, bottom: 800 }
const impulse = () => kick({ x: 0, y: 300, radius: 50 }, { x: 45, y: 300 }, 1, () => 0.5)
test('blast and laser throw characters above the pavement, land and settle at consistent positions', () => {
  for (const laser of [true, false]) {
    let resting
    for (const fps of [15, 30, 60, 120]) {
      const p = launch(impulse(), laser, () => 0.5)
      let peak = 0,
        rebound = 0,
        impacts = []
      for (let i = 0; i < fps * 4; i++) {
        const impact = fall(p, 1 / fps, bounds, 12)
        if (impact) impacts.push(impact)
        assert.ok(p.z >= 0)
        if (impacts.length) rebound = Math.max(rebound, p.z)
        else peak = Math.max(peak, p.z)
      }
      assert.ok(peak > (laser ? 200 : 95))
      assert.ok(impacts.length >= 2 && impacts[0] > impacts[1] * 3)
      assert.ok(rebound > 1 && rebound < peak * 0.08)
      assert.equal(p.z, 0)
      assert.equal(Math.hypot(p.vx, p.vy, p.vz, p.spin), 0)
      assert.ok(p.x > 100 && p.x < bounds.right - 12)
      assert.ok(p.y > bounds.top + 12 && p.y < bounds.bottom - 12)
      if (resting) assert.ok(Math.hypot(p.x - resting.x, p.y - resting.y) < 0.1)
      resting = p
    }
  }
})
test('a packed cabin spreads across the street even with the same outward impulse', () => {
  const bins = new Set()
  for (let i = 0; i < 100; i++) {
    let draw = 0
    const p = launch(impulse(), true, () => (++draw === 5 ? i / 100 : 0.5))
    fall(p, 4, bounds, 8)
    assert.ok(p.x > 45 && p.x < bounds.right - 8)
    bins.add(Math.floor(p.x / 50))
  }
  assert.ok(bins.size >= 7)
})
test('scroll and pane resizing do not drag a character with the viewport', () => {
  const a = launch(impulse(), true, () => 0.5)
  const b = { ...a }
  for (let i = 0; i < 180; i++) {
    fall(a, 1 / 60, bounds, 12)
    fall(b, 1 / 60, i ? { left: 10, right: 120, top: 700, bottom: 1200 } : bounds, 12)
    assert.deepEqual(a, b)
  }
  const resting = { ...a }
  fall(a, 0.1, bounds, 12)
  assert.deepEqual(a, resting)
})
test('the laser keeps the current altitude on another hit and can lift a settled character', () => {
  const p = launch(impulse(), false, () => 0.5)
  const fast = launch(impulse(), true, () => 0.5)
  assert.ok(fast.vx > p.vx * 2)
  fall(p, 0.3, bounds, 12)
  const lift = p.z
  launch(p, true, () => 0.5)
  assert.equal(p.z, lift)
  fall(p, 0.04, bounds, 12)
  assert.ok(p.z > lift)
  fall(p, 4, bounds, 12)
  assert.equal(p.z, 0)
  launch(p, true, () => 0.5)
  fall(p, 0.1, bounds, 12)
  assert.ok(p.z > 0)
})

import { traceCut, islands } from '../extensions/destruction/cuts.mjs'
test('laser cuts keep a partial groove, follow a bend and separate only after severance', () => {
  const w = 104,
    h = 286,
    mask = new Uint8Array(w * h).fill(1)
  const groups = () =>
    islands(mask, w, h, new Uint32Array(mask.length), new Uint32Array(mask.length))
  const cut = (ax, ay, bx, by) => traceCut(mask, w, h, ax, ay, bx, by, 2.15)
  cut(-5, 60, 47, 140)
  assert.equal(groups().length, 1)
  assert.equal(cut(-5, 60, 47, 140), 0)
  cut(47, 140, 110, 45)
  assert.equal(groups().length, 2)
  assert.equal(mask[140 * w + 47], 0)
  assert.equal(mask[58 * w + 47], 1)
  cut(50, -5, 50, 300)
  assert.equal(groups().length, 4)
  assert.equal(
    groups().reduce((sum, p) => sum + p.count, 0),
    mask.reduce((sum, v) => sum + v, 0),
  )
})
