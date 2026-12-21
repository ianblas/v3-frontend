import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onRequestGet } from '../functions/snapshot/[chain].js'
import { betaOrigin, betaRelay } from '../src/snapshotCache.mjs'
import entries from '../relay/contracts.json' with { type: 'json' }
import defaults from '../relay/projects.json' with { type: 'json' }
import { installReviewed, projectInfo, projectAddress, addresses } from '../src/venues.mjs'
import { directCounts, projects } from '../src/market.mjs'

test('reviewed cache honors each client revision without forwarding request headers', async () => {
  let saved,
    calls = 0
  const cache = {
    match: async () => saved?.clone(),
    put: async (_, v) => {
      saved = v
    },
  }
  const get = (tag) =>
    onRequestGet(
      {
        request: new Request(betaOrigin + '/snapshot/reviewed', {
          headers: { 'If-None-Match': tag },
        }),
        params: { chain: 'reviewed' },
        waitUntil() {},
      },
      cache,
      async (url, opts) => {
        calls++
        assert.equal(url, betaRelay + '/registry/1/reviewed')
        assert.equal(opts.headers, undefined)
        return Response.json({ revision: 2 }, { headers: { ETag: '"2"' } })
      },
    )
  assert.equal((await get('"1"')).status, 200)
  assert.equal(saved.headers.get('Cache-Control'), 'public, max-age=3')
  assert.equal((await get('"2"')).status, 304)
  assert.equal((await get('"1"')).status, 200)
  assert.equal(calls, 1)
})

test('open registry subscribers receive additions, grouping, updates and rollback', async () => {
  const anchor = '0x' + '1'.repeat(40),
    other = '0x' + '2'.repeat(40)
  const candidate = {
    ...defaults[0],
    id: 'example',
    name: 'Example',
    address: anchor,
    site: 'https://example.org/',
  }
  const row = { name: 'Example', category: 'router', house: 'example', source: 'Fixture' }
  const initial = { version: 1, chainId: 1, revision: 1, projects: defaults, entries }
  const next = {
    ...initial,
    revision: 2,
    projects: [...defaults, candidate],
    entries: { ...entries, [anchor]: row, [other]: row },
  }
  const events = new EventTarget()
  globalThis.document = events
  globalThis.location = { origin: 'http://localhost' }
  globalThis.window = globalThis
  let response = next
  let calls = 0
  const headers = []
  globalThis.fetch = async (url, opts) => {
    assert.equal(url, '/relay/registry/1/reviewed')
    headers.push(opts.headers)
    calls++
    return Response.json(response)
  }
  const { registry } = await import('../src/contracts.ts')
  let snapshot
  const stop = registry.subscribe((v) => (snapshot = v))
  const tick = async () => {
    events.dispatchEvent(new Event('visibilitychange'))
    await new Promise((resolve) => setImmediate(resolve))
  }
  try {
    await tick()
    assert.equal(snapshot[anchor].house, 'example')
    assert.equal(projectAddress(other), anchor)
    assert.equal(addresses.at(-1), anchor)
    const rows = [
      { to: other, id: 'a' },
      { to: anchor, id: 'b' },
    ]
    assert.equal(directCounts(rows).get(anchor), 2)
    assert.equal(projects(snapshot, { rows }, null, []).filter((p) => p.id === 'example').length, 1)
    for (const bad of [
      { chainId: 10 },
      { projects: [{ ...candidate, site: 'javascript:alert(1)' }] },
      { entries: {} },
      { revision: 1 },
    ]) {
      response = { ...next, revision: 3, ...bad }
      await tick()
      assert.equal(projectInfo(other).site, candidate.site)
      assert.equal(headers.at(-1)['If-None-Match'], '"2"')
    }
    response = { ...next, revision: 4, projects: [...defaults, { ...candidate, note: 'Updated' }] }
    await tick()
    assert.equal(projectInfo(other).note, 'Updated')
    response = { ...initial, revision: 5 }
    await tick()
    assert.equal(snapshot[anchor], undefined)
    assert.equal(projectInfo(other), undefined)
    assert.equal(projectAddress(other), other)
    assert.equal(installReviewed(next), false)
  } finally {
    stop()
  }
  const count = calls
  await tick()
  assert.equal(calls, count)
})
