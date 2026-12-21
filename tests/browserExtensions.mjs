import test from 'node:test'
import assert from 'node:assert/strict'
import { checkedFrame, restoreBrowserMod } from '../src/mods/browser/contract.mjs'
import { prepareReply } from '../src/mods/browser/reply.mjs'
import { createVM, previewVM } from '../src/mods/browser/vm.mjs'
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
      if (typeof window !== 'undefined' || typeof fetch !== 'undefined' || typeof localStorage !== 'undefined' || typeof process !== 'undefined') throw Error('unexpected globals')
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
test('reviewed source stays pinned for pasted and repository installations', async () => {
  const vm = await createVM(source)
  try {
    await previewVM(vm)
    assert.equal(vm.mod.controls.show.initial, true)
    assert.deepEqual(restoreBrowserMod(vm.mod), vm.mod)
    const item = { mod: vm.mod, enabled: true, origin: 'paste' }
    const raw = (entry) => JSON.stringify({ installed: [entry] })
    assert.deepEqual(restore(raw(item), []).installed, [item])
    assert.deepEqual(restore(raw({ ...item, origin: 'local' }), []).installed, [])
    const remote = { ...item, origin: 'test/example@v1' }
    assert.deepEqual(restore(raw(remote), []).installed, [remote])
    assert.deepEqual(
      restore(raw({ ...remote, mod: { ...vm.mod, source: undefined } }), []).installed,
      [],
    )
    assert.throws(() =>
      restoreBrowserMod({ ...vm.mod, controls: { evil: { label: 'Bad', initial: 22 } } }),
    )
    assert.throws(() => restoreBrowserMod({ ...vm.mod, hosts: ['https://example.com'] }))
  } finally {
    vm.dispose()
  }
})
test('split street state, lazy target reads and pane disposal', async () => {
  const vm = await createVM(source)
  let reads = 0
  const send = (id, show = true) =>
    vm.send(
      { op: 'frame', id, frame: { chain: id === 1 ? 'eth' : 'btc' }, prefs: { show } },
      async () => {
        reads++
        return JSON.stringify([{ kind: 'transaction', key: 'tx:abc', x: 89 }])
      },
    )
  try {
    const first = await send(1)
    assert.deepEqual(first.hide, ['abc'])
    assert.deepEqual(first.layers[0], [
      ['circle', 89, 1, 7],
      ['fill', { color: 0x33aaff, alpha: 1 }],
    ])
    assert.deepEqual(await send(1), { hide: [], layers: [null] })
    assert.equal(reads, 1)
    assert.equal((await send(2)).layers[0][0][2], 2)
    await vm.send({ op: 'dispose', id: 1 })
    assert.deepEqual((await send(1, false)).hide, [])
    assert.equal(reads, 2)
  } finally {
    vm.dispose()
  }
})
test('unsupported hooks, modules, invalid calls and runaway callbacks fail review', async () => {
  await assert.rejects(
    createVM(source.replace('../../src/mods/sdk', 'other-module')),
    /Unsupported import/,
  )
  await assert.rejects(createVM(source.replace('hooks:{layer', 'hooks:{rank')), /frontend build/)
  for (const [change, reason] of [
    ['throw Error("bad update")', 'bad update'],
    ['while(true) {}', 'interrupted'],
  ]) {
    const vm = await createVM(source.replace('let seen=false', change))
    try {
      await assert.rejects(previewVM(vm), new RegExp(reason))
    } finally {
      vm.dispose()
    }
  }
})
test('only bounded drawing primitives can be applied to the street', () => {
  for (const cmd of [
    ['destroy'],
    ['constructor'],
    ['circle', 1, 2, Infinity],
    ['fill', { color: 1, width: 500 }],
    ['moveTo', {}, 1],
    ['lineTo', 1],
  ]) {
    assert.throws(() => checkedFrame({ hide: [], layers: [[cmd]] }))
  }
  assert.throws(() => checkedFrame({ hide: ['a'.repeat(161)], layers: [] }))
  assert.throws(() => checkedFrame({ hide: [], layers: [Array(1025).fill(['closePath'])] }))
})

test('the published browser example can be pasted, reviewed and saved', async () => {
  const source = readFileSync('examples/block-marker/index.ts', 'utf8').trim()
  const guide = creatorGuide()
  assert.ok(guide.includes(source))
  assert.equal(prepareReply(guide.split('### Minimal example')[1].split('### Drawing')[0]), source)
  const vm = await createVM(prepareReply(source))
  try {
    await previewVM(vm)
    assert.equal(vm.mod.source, source)
  } finally {
    vm.dispose()
  }
})
test('the paste box accepts only complete modules', () => {
  for (const input of ['{}', 'otherFunction("sample")', 'export default {}', 'defineMod({})'])
    assert.throws(() => prepareReply(input))
})
