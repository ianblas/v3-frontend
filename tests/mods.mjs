import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseCatalog, validate, conflicts, activate, endpoint } from '../src/mods/manifest.mjs'
import { catalogURL, readBounded } from '../src/mods/repository.mjs'
import { readRelease, promote } from '../scripts/mod-catalog.mjs'
import { matches, effects, restore } from '../src/mods/library.mjs'
import { additionalSources, poolRequest, networkBlock } from '../src/mods/feeds.mjs'
import { reducePacket } from '../src/poolSync.mjs'
import { identity } from '../src/crowd.mjs'
import { loadWorkspace } from '../src/workspace.mjs'
const sample = parseCatalog(readFileSync('public/creator/first-mod.json', 'utf8'))[0]
const buddy = { ...sample, visual: { ...sample.visual, chains: ['eth', 'btc', 'ltc'] } }
const mods = [buddy]
const make = (id, visual) => ({ ...buddy, id, visual })
const ring = make('ring', { chains: ['eth'], ring: '#ffd356' })
const alt = make('other', { chains: ['eth'], companion: buddy.visual.companion })
const item = (mod) => ({ origin: mod === buddy ? 'bundled' : 'local', mod, enabled: true })
const network = { name: 'Custom', symbol: 'xyz', color: '#00cc88', relay: 'https://demo.example' }
const provider = { source: 'test', relay: 'https://test.example/api/', pollMs: 1800 }
test('catalog and single mod parsing share strict structural and complexity limits', () => {
  assert.deepEqual(parseCatalog(JSON.stringify(buddy)), [buddy])
  for (const bad of [
    null,
    [],
    make('empty', { chains: ['eth'] }),
    { mods: [buddy, buddy] },
    { mods: [buddy], featured: [buddy.id] },
    { ...buddy, api: 2 },
    { ...buddy, id: '../abc' },
    { ...buddy, script: 'alert()' },
    { ...buddy, website: 'javascript:test' },
    { ...buddy, network: { ...network, symbol: 'eth' } },
    { ...buddy, provider: { ...provider, pollMs: 1 } },
    ...[
      { chains: ['sol'], ring: '#ffd356' },
      { chains: [] },
      { scale: 7 },
      { oneIn: 0 },
      { label: 'html' },
      { ring: 'cyan' },
      { companion: { ...buddy.visual.companion, count: 4 } },
      {
        companion: { ...buddy.visual.companion, shapes: [['poly', '#ffffff', 1, 2, 3, 4, 5, -1]] },
      },
    ].map((v) => make('bad', { ...ring.visual, ...v })),
  ]) {
    assert.throws(() => parseCatalog(JSON.stringify(bad)))
  }
  assert.throws(() => parseCatalog('{"__proto__":1}'))
  assert.throws(() => parseCatalog(' '.repeat(262145)))
})
test('Orbit Buddy is selected by the transaction, independent of ordering and street', () => {
  const rider = { size: 1, fee: 1 },
    picked = (id) => matches(buddy.visual, rider, identity(id))
  const ids = Array.from({ length: 4096 }, (_, i) => '0x' + i.toString(16).padStart(64, '0'))
  const chosen = ids.filter(picked)
  assert.ok(chosen.length > 325 && chosen.length < 500)
  assert.deepEqual(ids.reverse().filter(picked).reverse(), chosen)
  assert.equal(effects(ring.visual).ring, 0xffd356)
  assert.ok(!matches({ ...ring.visual, minimumFee: 1.1 }, rider, 1))
  assert.ok(!matches({ ...ring.visual, minimumSize: 2 }, rider, 1))
})
test('only overlapping chains and channels conflict, approval is explicit and atomic', () => {
  const installed = [item(buddy), item(ring)]
  assert.deepEqual(conflicts(buddy, ring), [])
  assert.deepEqual(conflicts(alt, make('ltc', { ...alt.visual, chains: ['ltc'] })), [])
  assert.deepEqual(conflicts({ ...buddy, network }, { ...alt, network }), ['XYZ', 'ETH companion'])
  assert.throws(() => activate(installed, item(alt)))
  assert.throws(() => activate(installed, item(alt), ['ring']))
  assert.deepEqual(
    activate(installed, item(alt), [buddy.id]).map((x) => x.enabled),
    [false, true, true],
  )
  assert.equal(installed[0].enabled, true)
})
test('restore validates each row, preserves a working mod and never trusts a forged official source', () => {
  const saved = {
    installed: [
      item(buddy),
      item(alt),
      null,
      item({ ...ring, script: 'bad' }),
      { ...item(ring), origin: 'bundled' },
      item(ring),
    ],
    repos: ['abc/def', 'javascript:foo'],
    paused: true,
  }
  const restored = restore(JSON.stringify(saved), mods)
  assert.deepEqual(
    restored.installed.map((x) => x.enabled),
    [true, false, true],
  )
  assert.deepEqual(restored.repos, ['abc/def'])
  assert.equal(restored.paused, true)
  assert.deepEqual(restore('bad', mods).installed, [])
  const windows = [{ key: 'mods' }, { key: 'network:xyz' }, { key: 'network:../' }]
  assert.deepEqual(
    loadWorkspace(() => JSON.stringify({ windows })).windows.map((w) => w.key),
    ['mods', 'network:xyz'],
  )
})
test('repo import supports releases, public JSON and localhost with bounded streaming', async () => {
  const raw = 'https://raw.githubusercontent.com/team/repo/'
  for (const spec of [
    'team/repo',
    'https://github.com/team/repo.git',
    'https://github.com/team/repo/',
  ])
    assert.equal(catalogURL(spec), raw + 'HEAD/txstreet.json')
  for (const spec of ['team/repo@v1', 'https://github.com/team/repo/tree/v1'])
    assert.equal(catalogURL(spec), raw + 'v1/txstreet.json')
  assert.equal(catalogURL('http://127.0.0.1:4010/foo.json'), 'http://127.0.0.1:4010/foo.json')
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
test('promote one reviewed mod, prevent overwrites, preserve attribution, control featuring locally', () => {
  const root = mkdtempSync(join(tmpdir(), 'txstreet-mods-'))
  for (const file of ['txstreet.json', 'featured.json'])
    copyFileSync('mods/' + file, join(root, file))
  const input = join(root, 'contribution.json')
  const old = readFileSync(join(root, 'txstreet.json'), 'utf8')
  writeFileSync(input, JSON.stringify({ mods: [ring, alt] }))
  assert.throws(() => promote(root, input, []))
  promote(root, input, [ring.id, '--dry-run'])
  assert.equal(readFileSync(join(root, 'txstreet.json'), 'utf8'), old)
  promote(root, input, [ring.id, '--feature'])
  assert.equal(readRelease(root).featured[0], ring.id)
  assert.deepEqual(readRelease(root).mods.at(-1), ring)
  writeFileSync(input, JSON.stringify({ ...ring, version: '1.0.1' }))
  assert.throws(() => promote(root, input, []))
  promote(root, input, ['--update'])
  assert.equal(readRelease(root).mods.at(-1).version, '1.0.1')
  writeFileSync(input, JSON.stringify(ring))
  assert.throws(() => promote(root, input, ['--update']))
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
test('code hooks are build-only and exclusive policies require a switch', async () => {
  const ext = { ...ring, code: ['rank', 'settings'] }
  assert.throws(() => parseCatalog(JSON.stringify(ext)))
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

test('retired effect records cannot activate or displace other installed mods', () => {
  const stale = { ...buddy, id: 'retired', effect: 'obsolete' }
  assert.throws(() => parseCatalog(JSON.stringify(stale)))
  const saved = JSON.stringify({ installed: [item(stale), item(ring)] })
  assert.deepEqual(restore(saved, []).installed, [item(ring)])
})
