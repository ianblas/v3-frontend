import test from 'node:test'
import assert from 'node:assert/strict'
import { approvalFor, replacements, restoreBrowserMod } from '../src/mods/browser/contract.mjs'
import { prepareReply } from '../src/mods/browser/reply.mjs'
import { reviewSource } from '../src/mods/browser/vm.mjs'
import { loadApproved } from '../src/mods/browser/direct.mjs'
import { modStats, statSource } from '../src/mods/stats.mjs'
import { visualMask } from '../src/mods/visuals.mjs'
import { get } from 'svelte/store'
import { restore } from '../src/mods/library.mjs'
import { readFileSync } from 'node:fs'
import { creatorGuide } from '../scripts/guide.mjs'
const extractSource = prepareReply
const source = `import {defineMod, type SceneFrame} from '../../src/mods/sdk'
let count:number = 0
export default defineMod({
  manifest:{api:1,id:'probe',version:'1.0.0',name:'Probe',description:'Draw once',author:'Test'},
  settings:{show:{label:'Show',initial:true}},
  hooks:{layer(root,chain,prefs,graphics) {
    const g = graphics()
    let seen=false
    return {update(frame:SceneFrame) {
      if(!prefs.show || seen) return
      const target=frame.targets().find(t=> t.kind==='transaction')
      if(!target || !frame.targets().length) return
      frame.hideTransaction?.(target.key.slice(3))
      g.clear().circle(target.x,++count,7).fill('#33aaff')
      seen=true
    },dispose(){g.clear()}}
  }}
})`
const fence = '\x60\x60\x60'
const reply = 'Explanation\n' + fence + 'ts\n' + source + '\n' + fence + '\nDone'
test('extract only one complete module from a chat reply', () => {
  assert.equal(extractSource(reply), source)
  assert.equal(extractSource(source), source)
  assert.equal(extractSource(reply.replace('ts\nimport', '\nimport')), source)
  assert.throws(() => extractSource(reply + '\n' + reply), /one complete/)
  assert.throws(() => extractSource('just instructions'))
  assert.throws(() => extractSource(source + ' '.repeat(262144)))
})
async function trusted(text, origin = 'paste') {
  const mod = await reviewSource(prepareReply(text))
  return { mod, origin, enabled: true, approval: await approvalFor(mod, origin) }
}
test('approval covers exact code, metadata and origin and never upgrades old permissions', async () => {
  for (const origin of ['paste', 'test/example@v1']) {
    const item = await trusted(reply, origin)
    const read = (entry) => restore(JSON.stringify({ installed: [entry] }), []).installed
    assert.deepEqual(read(item), [item])
    assert.deepEqual(restoreBrowserMod(item.mod), item.mod)
    assert.deepEqual(read({ ...item, origin: 'local' }), [])
    assert.equal(read({ ...item, approval: undefined })[0].enabled, false)
    assert.deepEqual(read({ ...item, mod: { ...item.mod, source: undefined } }), [])
    assert.throws(() => restoreBrowserMod({ ...item.mod, hosts: ['http://example.com'] }))
    const [saved] = read(item)
    assert.ok((await loadApproved(saved, () => true)).hooks.layer)
    for (const change of [
      { approval: undefined },
      { enabled: false },
      { origin: 'other/repo' },
      { mod: { ...item.mod, name: 'Other' } },
      { mod: { ...item.mod, source: 'throw Error("must never run")' } },
    ])
      await assert.rejects(
        loadApproved({ ...saved, ...change }, () => true),
        /approve/,
      )
    assert.equal(await loadApproved(saved, () => false), undefined)
  }
})
test('a redundant sceneApi on a layer survives review, restore and activation without a renderer claim', async () => {
  const text = source.replace('  hooks:{', '  sceneApi:1, provide:{}, hooks:{start(){},')
  const item = await trusted(text)
  assert.equal(item.mod.source, text)
  assert.deepEqual(item.mod.code, ['start', 'layer'])
  assert.deepEqual(replacements(item.mod), [])
  const [saved] = restore(JSON.stringify({ installed: [item] }), []).installed
  assert.deepEqual(saved, item)
  assert.ok((await loadApproved(saved, () => true)).hooks.layer)
  await assert.rejects(
    reviewSource(text.replace('sceneApi:1', 'sceneApi:2')),
    /Unsupported sceneApi/,
  )
})
test('only a lane provider that opts in advertises Scene API 1', async () => {
  const renderer = source.replace('  hooks:{', "  provide:{'txstreet.lane@1':()=>{}}, hooks:{")
  assert.ok(!(await reviewSource(renderer)).code.includes('scene@1'))
  const mod = await reviewSource(renderer.replace('provide:', 'sceneApi:1, provide:'))
  assert.ok(mod.code.includes('scene@1'))
  assert.deepEqual(restoreBrowserMod(mod), mod)
  assert.deepEqual(replacements(mod), ['txstreet.lane@1'])
})
test('review is isolated, real hooks and declared core overrides activate only on approval', async () => {
  const code =
    source.slice(0, source.indexOf('  hooks:')) +
    `
    provide:{'txstreet.forecast@1':()=>42}, exclusive:['street.pointer'],
    hooks:{ start(host) { host.started=true;return ()=>host.started=false },rank(){return 4} }
  })`
  const item = await trusted(code)
  assert.deepEqual(replacements(item.mod), ['txstreet.forecast@1', 'rank'])
  assert.deepEqual(restoreBrowserMod(item.mod), item.mod)
  const mod = await loadApproved(item, () => true)
  assert.equal(mod.provide['txstreet.forecast@1'](), 42)
  const host = {}
  const dispose = mod.hooks.start(host)
  assert.equal(host.started, true)
  dispose()
  assert.equal(host.started, false)
  await assert.rejects(reviewSource('document.body.remove();' + source), /document/)
  await assert.rejects(reviewSource('while(true){};' + source), /interrupted/)
  await assert.rejects(
    reviewSource(source.replace('../../src/mods/sdk', 'other-module')),
    /Unsupported import/,
  )
  await assert.rejects(reviewSource(code.replace('forecast', 'bogus')), /unsupported core/)
  await assert.rejects(reviewSource(source.replace('layer(root', 'bogus(root')), /documented hook/)
})
test('a pasted layer hides routes and shares a once-per-second stat across single and split panes', async () => {
  const text =
    source.slice(0, source.indexOf('  hooks:')) +
    `
    hooks:{layer(){ return {update(frame) {
      frame.hideHoverPaths()
      frame.stat('Goober', Math.floor(frame.time))
    }}}}
  })`
  const mod = await loadApproved(await trusted(text), () => true)
  const pane = (chain) => {
    const stats = statSource(chain, mod.manifest)
    const mask = visualMask()
    const layer = mod.hooks.layer({}, chain, {}, () => assert.fail('no graphics needed'))
    return {
      stats,
      mask,
      update(time) {
        mask.reset()
        layer.update({ ...mask, stat: stats.stat, time })
      },
    }
  }
  const a = pane('eth'),
    b = pane('btc')
  try {
    a.update(1)
    assert.deepEqual(
      get(modStats).map((r) => [r.chain, r.label, r.value]),
      [['eth', 'Goober', 1]],
    )
    assert.ok(a.mask.hides('hoverPaths'))
    assert.ok(!a.mask.hides('tileOutlines') && !a.mask.hides('hoverTooltips'))
    assert.ok(!b.mask.hides('hoverPaths'))
    b.update(1.4)
    assert.deepEqual(
      get(modStats).map((r) => r.value),
      [1, 1],
    )
    assert.ok(b.mask.hides('hoverPaths'))
    a.update(2)
    b.update(2.1)
    assert.deepEqual(
      get(modStats).map((r) => r.value),
      [2, 2],
    )
    a.mask.hideVisual('tileOutlines')
    assert.ok(a.mask.hides('hoverPaths') && a.mask.hides('tileOutlines'))
    a.mask.reset()
    assert.ok(!a.mask.hides('hoverPaths') && !a.mask.hides('tileOutlines'))
    a.stats.dispose()
    a.stats.stat('late', 3)
    assert.deepEqual(
      get(modStats).map((r) => r.chain),
      ['btc'],
    )
    b.stats.stat('Goober', null)
    assert.deepEqual(get(modStats), [])
  } finally {
    a.stats.dispose()
    b.stats.dispose()
  }
})
test('stat labels are scoped per mod and invalid or excessive rows are rejected', () => {
  const a = statSource('eth', { id: 'one', name: 'One' }),
    b = statSource('eth', { id: 'two', name: 'Two' })
  try {
    a.stat('Goober', 0)
    b.stat('Goober', 'test')
    assert.deepEqual(
      get(modStats).map((x) => x.value),
      [0, 'test'],
    )
    a.dispose()
    assert.equal(get(modStats)[0].id, 'two')
    assert.throws(() => b.stat('Bad', Infinity))
    assert.throws(() => b.stat('Bad', {}))
    assert.throws(() => b.stat('a'.repeat(49), 1))
    for (let i = 0; i < 15; i++) b.stat(String(i), i)
    assert.throws(() => b.stat('excess', 1))
  } finally {
    a.dispose()
    b.dispose()
  }
})

test('the published browser example can be pasted, reviewed and saved', async () => {
  const source = readFileSync('examples/block-marker/index.ts', 'utf8').trim()
  const guide = creatorGuide()
  assert.ok(guide.includes(source))
  assert.equal(prepareReply(guide.split('### Minimal example')[1].split('### Drawing')[0]), source)
  const item = await trusted(source)
  const mod = await loadApproved(item, () => true)
  const g = {
    clear() {
      return this
    },
    circle() {
      return this
    },
    fill() {},
  }
  const layer = mod.hooks.layer({}, 'eth', {}, () => g)
  layer.update({ time: 1, targets: () => [{ kind: 'block', x: 1, y: 2 }] })
  layer.dispose()
  assert.equal(item.mod.source, source)
})
test('the paste box accepts only complete modules', () => {
  for (const input of ['{}', 'otherFunction("sample")', 'export default {}', 'defineMod({})'])
    assert.throws(() => prepareReply(input))
})

test('the creator accepts all SDK hooks and documents the named native visuals', async () => {
  const { nativeVisuals } = await import('../src/mods/visuals.mjs')
  const guide = creatorGuide()
  for (const name of nativeVisuals) assert.ok(guide.includes('`' + name + '`'), name)
  const api = guide.split('export type Hooks = {').at(-1).split('\n}')[0]
  const names = Array.from(api.matchAll(/^  (\w+)\?:/gm), (m) => m[1])
  assert.ok(names.includes('layer') && names.includes('start') && names.includes('theme'))
  const text =
    source.slice(0, source.indexOf('  hooks:')) +
    `
    hooks:{${names.map((k) => (k === 'theme' ? "theme:{id:'probe'}" : k + '(){}')).join(',')}}
  })`
  const withFeeds = text.replace(
    "id:'probe',version",
    "id:'probe', network:{name:'Demo',symbol:'demo',color:'#ffbb99',relay:'https://example.com'},provider:{relay:'https://example.com',source:'demo',pollMs:5000},version",
  )
  const item = await trusted(withFeeds)
  assert.deepEqual(item.mod.code, names)
  assert.deepEqual(restoreBrowserMod(item.mod), item.mod)
})
