import test from 'node:test'
import assert from 'node:assert/strict'
import { playPath, playRequest, playSession } from '../src/mods/play.mjs'
import { showTour } from '../src/site/tour.mjs'

const mod = { id: 'destruction', name: 'Destruction', exclusive: ['street.pointer'] }
const library = { installed: [], paused: false }
const url = (path) => new URL(path, 'https://example.org')
const request = (path, saved = library) => playRequest(url(path), [mod], saved)

test('play links carry only the selected streets and reviewed game ID', () => {
  for (const path of ['/v/eth', '/v/btc-eth', '/v/ltc']) {
    const link = playPath(mod.id, path)
    assert.equal(link, path + '?play=destruction')
    assert.equal(request(link).mod, mod)
    assert.equal(showTour(url(link)), false)
  }
  assert.equal(playPath(mod.id, '/mods'), '/v/eth-btc?play=destruction')
  assert.equal(playPath(mod.id, '/v/personal'), '/v/eth-btc?play=destruction')
})
test('no play via repositories, saved extensions, ambiguous parameters or safe mode', () => {
  const saved = { ...library, installed: [{ mod: { id: 'mine', source: 'code' }, enabled: false }] }
  for (const path of [
    '/v/eth?play=mine',
    '/v/eth?play=https://example.org/x.ts',
    '/mods?play=destruction',
    '/v/eth?play=destruction&play=mine',
    '/v/eth?mods=on&mods=off&play=destruction',
    '/v/eth?play=__proto__',
  ])
    assert.equal(request(path, saved).mod, undefined)
})
test('paused and conflicting mods are respected without changing installed choices', () => {
  const link = playPath(mod.id, '/v/btc')
  assert.match(request(link, { ...library, paused: true }).error, /Resume/)
  const saved = {
    ...library,
    installed: [{ mod: { ...mod, id: 'another', name: 'Another' }, enabled: true }],
  }
  assert.match(request(link, saved).error, /Another/)
  assert.equal(saved.installed[0].enabled, true)
  const inactive = { ...library, installed: [{ mod, enabled: false }] }
  assert.equal(request(link, inactive).mod, mod)
  assert.equal(inactive.installed[0].enabled, false)
})

test('links need explicit, tab-local consent, including after reload or interruption', () => {
  const link = request('/v/eth?play=destruction')
  for (const interruption of [
    {},
    { error: 'paused' },
    { error: 'conflict' },
    { mod: { id: 'other' } },
  ]) {
    const session = playSession()
    assert.equal(session.confirm(mod), false)
    assert.deepEqual(session.read(link), { invitation: mod })
    assert.equal(session.confirm({ ...mod }), false)
    assert.equal(session.confirm(mod), true)
    assert.equal(session.read(link).mod, mod)
    assert.equal(playSession().read(link).mod, undefined)
    session.read(interruption)
    assert.deepEqual(session.read(link), { invitation: mod })
  }
})

test('Play now starts in place, exits cleanly and never preapproves links', () => {
  const session = playSession()
  const here = url('/v/ltc-eth?tour=0#focus')
  const before = here.href
  assert.equal(session.start(mod.id, [mod], library).mod, mod)
  assert.equal(session.current(here, [mod], library).mod, mod)
  assert.equal(here.href, before)
  assert.deepEqual(playSession().current(here, [mod], library), {})
  session.stop()
  assert.deepEqual(session.current(here, [mod], library), {})
  session.start(mod.id, [mod], library)
  const link = url(playPath(mod.id, '/v/eth'))
  assert.deepEqual(session.current(link, [mod], library), { invitation: mod })
})

test('in-place play respects the catalog, conflicts, pause and safe mode', () => {
  const session = playSession()
  const here = url('/v/btc')
  assert.ok(session.start('unknown', [mod], library).error)
  const other = { mod: { ...mod, id: 'other', name: 'Other' }, enabled: true }
  assert.match(session.start(mod.id, [mod], { ...library, installed: [other] }).error, /Other/)
  session.start(mod.id, [mod], library)
  assert.match(session.current(here, [mod], { ...library, paused: true }).error, /Resume/)
  assert.deepEqual(session.current(here, [mod], library), {})
  session.start(mod.id, [mod], library)
  assert.deepEqual(session.current(url('/v/btc?mods=off'), [mod], library), {})
})
