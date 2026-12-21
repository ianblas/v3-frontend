import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Ajv from 'ajv/dist/2020.js'
import { parseCatalog, slots } from '../src/mods/manifest.mjs'
import { coreKeys } from '../src/mods/services.mjs'
import { creatorGuide } from '../scripts/guide.mjs'
import { createMod } from '../scripts/new-mod.mjs'
const read = (name) => readFileSync('public/creator/' + name, 'utf8')
const schema = JSON.parse(read('txstreet.schema.json'))
const check = new Ajv({ strictTuples: false, strictRequired: false }).compile(schema)
const sample = JSON.parse(read('first-mod.json'))
test('published JSON Schema and importer agree on examples and malformed mods', () => {
  const network = {
    symbol: 'nova',
    name: 'Nova',
    color: '#33ba00',
    relay: 'https://example.com/v1',
  }
  const provider = { source: 'mine', relay: 'http://localhost:8080', pollMs: 1000 }
  for (const input of [
    sample,
    { mods: [sample] },
    { mods: [] },
    { ...sample, network, provider },
    { ...sample, visual: { chains: ['eth'], label: 'fee' } },
    {
      ...sample,
      visual: {
        chains: ['ltc'],
        companion: { count: 2, motion: 'float', shapes: [['poly', '#ffffff', 1, 2, 3, 4, 5, 6]] },
      },
    },
  ]) {
    assert.ok(check(input), JSON.stringify(check.errors))
    parseCatalog(JSON.stringify(input))
  }
  for (const patch of [
    { api: 2 },
    { script: 'code' },
    { effect: 'obsolete' },
    { visual: { chains: ['eth'] } },
    { provider: { ...provider, pollMs: 999 } },
    { network: { ...network, symbol: 'btc' } },
    {
      visual: {
        chains: ['ltc'],
        companion: {
          count: 1,
          motion: 'float',
          shapes: [['poly', '#ffffff', 1, 2, 3, 4, 5, 6, 7]],
        },
      },
    },
  ]) {
    const input = { ...sample, ...patch }
    assert.equal(check(input), false)
    assert.throws(() => parseCatalog(JSON.stringify(input)))
  }
})
test('the creator spec covers every versioned service and visual channel', () => {
  const doc = creatorGuide()
  assert.ok(doc.includes('## Building mods that work together'))
  assert.ok(doc.includes('## Relay protocol'))
  assert.ok(doc.includes('](creator/first-mod.json)'))
  for (const key of [...coreKeys, ...slots]) assert.ok(doc.includes('`' + key + '`'), key)
  assert.deepEqual(schema.$defs.visual.anyOf.map((v) => v.required[0]).sort(), [...slots].sort())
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
import { codePrompt, assistants, launchURL } from '../src/mods/prompts.mjs'
import { fracture, kick, ricochet, launch } from '../extensions/destruction/physics.mjs'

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
  assert.throws(() => parseCatalog(JSON.stringify({ ...sample, exclusive: ['street.pointer'] })))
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
test('one TypeScript prompt delegates implementation choices and supports remixes', () => {
  const guide = creatorGuide()
  assert.doesNotMatch(guide, /street effect implementation|fx\.path|Paste the final code block/i)
  assert.ok(guide.includes('export type SceneFrame'))
  const prompt = codePrompt('Paint & play #1 🔥', 'destruction', 'https://demo.example')
  assert.match(prompt, /extensions\/destruction\//)
  assert.match(prompt, /TypeScript/)
  assert.match(prompt, /Infer the required hooks/)
  assert.match(prompt, /one fenced TypeScript block/)
  const idea = 'Let me track my wallet from both open chains'
  const fresh = codePrompt(idea, '', 'https://demo.example')
  assert.ok(fresh.includes(idea))
  assert.doesNotMatch(codePrompt(idea, '', 'http://127.0.0.1:5180'), /127\.0\.0\.1/)
  assert.match(fresh, /hooks.layer/)
  assert.match(guide, /Browser installation/)
  assert.match(fresh, /v3-frontend/)
  assert.match(fresh, /src\/mods\/sdk.ts/)
  assert.match(fresh, /defineMod/)
  assert.doesNotMatch(fresh, /Remix|fx\.|street\(|Paste the reply/i)
  for (const assistant of assistants.filter((a) => a.query))
    assert.equal(new URL(launchURL(assistant, fresh)).searchParams.get('q'), fresh)
  assert.ok(prompt.includes('https://demo.example/AGENTS.md'))
  for (const assistant of assistants) {
    const link = new URL(launchURL(assistant, prompt))
    assert.equal(link.searchParams.get('q'), assistant.name === 'Gemini' ? null : prompt)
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
test('laser launches faster and reflects off all four boundaries at low FPS', () => {
  const bounds = { left: -500, right: 700, top: 100, bottom: 800 }
  const impulse = () => kick({ x: 0, y: 300, radius: 50 }, { x: 45, y: 300 }, 1, () => 0.5)
  const speed = (p) => Math.hypot(p.vx, p.vy)
  assert.ok(
    speed(launch(impulse(), true, () => 0.5)) > 2 * speed(launch(impulse(), false, () => 0.5)),
  )
  for (const [x, y, vx, vy] of [
    [-485, 300, -850, 0],
    [685, 300, 850, 0],
    [20, 113, 0, -850],
    [20, 788, 0, 850],
  ]) {
    const p = { x, y, vx, vy, spin: 1, angle: 0 }
    assert.ok(ricochet(p, 0.12, bounds, 10))
    assert.ok(vx ? p.vx * vx < 0 : p.vy * vy < 0)
    for (let i = 0; i < 120; i++) {
      ricochet(p, 1 / 15, bounds, 10)
      assert.ok(p.x >= -490 && p.x <= 690 && p.y >= 110 && p.y <= 790)
    }
  }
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
