import test from 'node:test'
import assert from 'node:assert/strict'
import { validate, conflicts, activate, endpoint } from '../src/mods/manifest.mjs'
import { sourceURL, readBounded, loadSource } from '../src/mods/repository.mjs'
import { restore } from '../src/mods/library.mjs'
import { additionalSources, poolRequest, networkBlock } from '../src/mods/feeds.mjs'
import { reducePacket } from '../src/poolSync.mjs'
import { loadWorkspace } from '../src/workspace.mjs'
const ring = {
  id: 'ring',
  api: 1,
  version: '1.0.0',
  name: 'Ring',
  description: 'Test extension',
  author: 'Test',
}
const item = (mod) => ({ origin: 'bundled', mod, enabled: true })
const network = { name: 'Custom', symbol: 'xyz', color: '#00cc88', relay: 'https://demo.example' }
const provider = { source: 'test', relay: 'https://test.example/api/', pollMs: 1800 }
test('TypeScript metadata and provider URLs are validated', () => {
  assert.equal(validate(ring), ring)
  for (const bad of [
    null,
    [],
    { ...ring, api: 2 },
    { ...ring, id: '../abc' },
    { ...ring, script: 'alert()' },
    { ...ring, website: 'javascript:test' },
    { ...ring, network: { ...network, symbol: 'eth' } },
    { ...ring, provider: { ...provider, pollMs: 1 } },
  ])
    assert.throws(() => validate(bad))
})
test('network conflicts require approval and never disable other extensions', () => {
  const a = { ...ring, id: 'alpha', network },
    b = { ...ring, id: 'beta', network }
  const installed = [item(a), item(ring)]
  assert.deepEqual(conflicts(a, b), ['XYZ'])
  assert.throws(() => activate(installed, item(b)))
  assert.throws(() => activate(installed, item(b), ['ring']))
  assert.deepEqual(
    activate(installed, item(b), ['alpha']).map((x) => x.enabled),
    [false, true, true],
  )
  assert.equal(installed[0].enabled, true)
})
test('restore rejects a forged official source, malformed entries and duplicates', () => {
  const saved = {
    installed: [null, item({ ...ring, id: 'fake' }), item(ring), item(ring)],
    repos: ['abc/def', 'javascript:foo'],
    paused: true,
  }
  const restored = restore(JSON.stringify(saved), [ring])
  assert.deepEqual(restored.installed, [item(ring)])
  assert.deepEqual(restored.repos, ['abc/def'])
  assert.equal(restored.paused, true)
  assert.deepEqual(restore('bad', [ring]).installed, [])
  const windows = [{ key: 'mods' }, { key: 'network:xyz' }, { key: 'network:../' }]
  assert.deepEqual(
    loadWorkspace(() => JSON.stringify({ windows })).windows.map((w) => w.key),
    ['mods', 'network:xyz'],
  )
})
test('repo import supports releases, direct TypeScript and localhost with bounded streaming', async () => {
  const raw = 'https://raw.githubusercontent.com/team/repo/'
  for (const spec of [
    'team/repo',
    'https://github.com/team/repo.git',
    'https://github.com/team/repo/',
  ])
    assert.equal(sourceURL(spec), raw + 'HEAD/index.ts')
  for (const spec of ['team/repo@v1', 'https://github.com/team/repo/tree/v1'])
    assert.equal(sourceURL(spec), raw + 'v1/index.ts')
  assert.equal(sourceURL('http://127.0.0.1:4010/foo.ts'), 'http://127.0.0.1:4010/foo.ts')
  for (const url of [
    'data:,x',
    'javascript:x',
    'file:///example',
    'http://example.com',
    'https://me:key@example.com',
    'https://example.com/?key=1',
  ])
    assert.throws(() => endpoint(url))
  await assert.rejects(() => readBounded(new Response('large'), 4))
  assert.equal(await readBounded(new Response('🎨'), 4), '🎨')
})
test('a mod backend uses the canonical reducer with its own cursor and wire source', () => {
  const source = additionalSources([validate({ ...ring, provider })])[0]
  assert.equal(
    poolRequest('eth', source, 23),
    'https://test.example/api/pool/eth?since=23&source=test',
  )
  assert.equal(poolRequest('btc', undefined, 0), '/relay/pool/btc?since=0')
  const tx = {
    id: '0x' + 'c'.repeat(64),
    from: '0x' + 'a'.repeat(40),
    fee: 3,
    size: 2,
    amount: '10',
    nonce: 4,
    gas: 21000,
  }
  const packet = { at: 10, source: 'test', pending: [tx], total: 1 }
  const { next } = reducePacket(null, packet, 'eth', source, 100)
  assert.equal(next.source, 'mod_ring')
  assert.equal(next.rows[0].id, tx.id)
  assert.throws(() => reducePacket(null, { ...packet, source: 'publicnode' }, 'eth', source, 101))
  assert.throws(() =>
    reducePacket(null, { ...packet, pending: [{ ...tx, height: 1 }] }, 'eth', source, 101),
  )
  assert.equal(
    reducePacket(
      next,
      { at: 20, base: 10, source: 'test', removed: [tx.id], total: 0 },
      'eth',
      source,
      200,
    ).next.rows.length,
    0,
  )
})
test('network blocks reject duplicate rows, invalid dimensions and unsupported ids', () => {
  const block = {
    id: 'block-1',
    height: 8,
    rows: [
      { id: 'foo', used: 34000 },
      { id: 'bar', vsize: 142 },
    ],
  }
  assert.deepEqual(
    networkBlock(block).rows.map((x) => x.vsize),
    [34000, 142],
  )
  for (const rows of [[...block.rows, block.rows[0]], [{ id: 'test', size: 0 }], [{ id: '<x>' }]])
    assert.throws(() => networkBlock({ ...block, rows }))
})
test('import reads only the selected file and never sends credentials', async (t) => {
  const signal = new AbortController().signal
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://raw.githubusercontent.com/team/repo/v2/index.ts')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    return new Response('source text')
  })
  assert.equal(await loadSource('team/repo@v2', signal), 'source text')
  assert.throws(() => sourceURL('https://example.org/list.json'))
})
import { applyPolicy, policyCache } from '../src/mods/policy.mjs'
import { gasBuses } from '../src/projections.mjs'
import { bitcoinForecast } from '../src/bitcoinPacking.mjs'
import { seating } from '../src/seating.mjs'
import { asset } from '../src/mods/assets.mjs'

const experiment = {
  manifest: { name: 'Fixture' },
  prefs: {},
  hooks: { rank: (r) => r.score, estimateGas: (r) => r.predicted },
}
test('a code mod changes queue and packing bids without changing paid fees, eligibility or nonce order', () => {
  const tx = (id, score, fee, nonce = 0, from = id) => ({
    id,
    score,
    fee,
    gas: 26000,
    estimatedGas: 25000,
    predicted: 21000,
    from,
    nonce,
    accountNonce: 0,
  })
  const rows = [
    tx('a', 3, 16),
    tx('b', 9, 10),
    tx('c', 15, 15, 1, 'b'),
    tx('gap', 90, 13, 2),
    tx('low', 100, 0),
  ]
  const raw = { rows, ids: rows.map((x) => x.id), nextBaseFee: 1 }
  const block = { rows: [], limit: 68000, used: 34000, baseFee: 1 }
  const pool = applyPolicy(raw, 'eth', [block], experiment, experiment)
  assert.deepEqual(gasBuses(rows, block, 1)[0].ids, ['a', 'b'])
  assert.deepEqual(gasBuses(pool.rows, block, 1, pool.policy)[0].ids, ['b', 'c', 'a'])
  assert.equal(raw.rows[0].estimatedGas, 25000)
  assert.equal(pool.rows[0].estimatedGas, 21000)
  assert.equal(pool.rows[0].fee, 16)
  const bad = {
    ...experiment,
    hooks: {
      rank: () => {
        throw Error('no score')
      },
      estimateGas: () => Infinity,
    },
  }
  const fallback = applyPolicy(raw, 'eth', [block], bad, bad)
  assert.deepEqual(gasBuses(fallback.rows, block, 1, fallback.policy), gasBuses(rows, block, 1))
})
test('Bitcoin strategy changes candidate order and sidewalk while keeping parent order and real medians', () => {
  const rows = [
    { id: 'a', vsize: 300000, score: 1, fee: 8 },
    { id: 'p', vsize: 300000, score: 3, fee: 1 },
    { id: 'kid', vsize: 300000, score: 25, fee: 5, parents: ['p'] },
  ]
  const raw = { rows, ids: rows.map((x) => x.id), plan: [] }
  const cache = policyCache()
  const pool = cache(raw, 'btc', [], experiment)
  assert.equal(cache(raw, 'btc', [], experiment), pool)
  assert.equal(cache(raw, 'btc', [], undefined), raw)
  const [first] = bitcoinForecast(pool, 1)
  assert.deepEqual(first.ids, ['p', 'kid', 'a'])
  assert.equal(first.median, 5)
  assert.deepEqual(
    seating(pool, [], 'btc').waiting.map((x) => x.id),
    ['kid', 'p', 'a'],
  )
  assert.deepEqual(
    raw.rows.map((r) => r.fee),
    [8, 1, 5],
  )
})
test('exclusive policies require a switch and undeclared hosts are blocked', async () => {
  const ext = { ...ring, code: ['rank', 'settings'] }
  assert.throws(() => validate(ext))
  assert.deepEqual(conflicts(ext, { code: ['rank'] }), ['rank'])
  assert.throws(() => validate({ ...ring, hosts: ['https://example.org'] }))
  await assert.rejects(
    () => asset(['https://example.com'], 'https://example.org/a.png'),
    /Undeclared/,
  )
  const previously = JSON.stringify({ installed: [{ origin: 'bundled', mod: ext, enabled: true }] })
  const revised = { ...ext, hosts: ['https://assets.example.org'] }
  assert.equal(restore(previously, [revised]).installed[0].enabled, false)
})

import { compose, checkContracts, resolveMods } from '../src/mods/services.mjs'
import { move, fromScreen, strength, distance } from '../extensions/destruction/physics.mjs'

test('major-version services support dependency order, cycles, and safe provider replacement', () => {
  const a = { id: 'a', provides: ['lab.feed@1'] },
    b = { id: 'b', requires: ['lab.feed@1'], provides: ['lab.orders@2'] }
  const c = { id: 'c', requires: ['lab.orders@2', 'txstreet.lane@1'] }
  checkContracts(a.provides, b.requires)
  assert.throws(() => checkContracts(['txstreet.unknown@1'], []))
  assert.throws(() => checkContracts(['lab.feed'], []))
  assert.deepEqual(
    resolveMods([c, b, a]).ready.map((x) => x.id),
    ['a', 'b', 'c'],
  )
  assert.equal(resolveMods([c, b, { ...a, provides: ['lab.feed@2'] }]).missing.size, 2)
  assert.equal(resolveMods([{ ...a, requires: ['lab.orders@2'] }, b]).missing.size, 2)
  assert.deepEqual(conflicts(a, { provides: ['lab.feed@2'] }), [])
  assert.deepEqual(conflicts(a, { provides: ['lab.feed@1'] }), ['lab.feed@1'])
  const provider = { manifest: a, provide: { 'txstreet.lane@1': 'custom', 'lab.feed@1': 42 } }
  const services = compose([provider], { 'txstreet.lane@1': 'default' })
  assert.equal(services.owner('txstreet.lane@1'), 'a')
  assert.equal(services.get('txstreet.lane@1'), 'custom')
  assert.equal(services.get('lab.feed@1'), 42)
  assert.throws(() => compose([provider, provider], {}))
})
test('blast geometry follows both camera directions and caps charging', () => {
  const frame = { scale: 2, offset: -95, origin: 300 }
  assert.deepEqual(fromScreen(340, 220, frame), { x: 20, y: 15 })
  assert.deepEqual(fromScreen(260, 220, { ...frame, mirrored: true }), { x: 20, y: 15 })
  assert.equal(distance({ x: 20, y: 17 }, { x: 20, y: 120, width: 100, height: 286 }), 0)
  assert.equal(distance({ x: 10, y: 0 }, { x: 50, y: 0, width: 20, height: 60 }), 30)
  assert.ok(strength(1, false) > strength(0, false))
  assert.equal(strength(1, false), strength(800, false))
})
test('debris contacts the ground and comes to rest across supported frame rates', () => {
  const simulate = (fps) => {
    const p = { x: 0, y: 0, z: 0, vx: 120, vy: -10, vz: 180, angle: 0, spin: 2 }
    for (let i = 0; i < fps * 3; i++) {
      move(p, 1 / fps)
      assert.ok(p.z >= 0)
    }
    assert.equal(p.z, 0)
    assert.ok(Math.abs(p.vx) < 0.01)
    return p.x
  }
  assert.ok(Math.abs(simulate(15) - simulate(60)) < 5)
})
