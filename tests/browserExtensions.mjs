import test from 'node:test'
import assert from 'node:assert/strict'
import { checkedFrame, restoreBrowserMod } from '../src/mods/browser/contract.mjs'
import { prepareReply } from '../src/mods/browser/reply.mjs'
import { createVM, previewVM } from '../src/mods/browser/vm.mjs'
import { restore } from '../src/mods/library.mjs'
import { parseCatalog } from '../src/mods/manifest.mjs'

import { browserInstructions } from '../src/mods/prompts.mjs'
const extractSource = (text) => prepareReply(text).source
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
test('preview and persistence preserve a local extension and reject remote code', async () => {
  const vm = await createVM(source)
  try {
    await previewVM(vm)
    assert.equal(vm.mod.controls.show.initial, true)
    assert.deepEqual(restoreBrowserMod(vm.mod), vm.mod)
    const item = { mod: vm.mod, enabled: true, origin: 'paste' }
    const raw = (entry) => JSON.stringify({ installed: [entry] })
    assert.deepEqual(restore(raw(item), []).installed, [item])
    assert.deepEqual(restore(raw({ ...item, origin: 'local' }), []).installed, [])
    assert.throws(() => parseCatalog(JSON.stringify(vm.mod)), /Unknown field/)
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

test('the actual template in the agent prompt passes browser review', async () => {
  const { source, converted } = prepareReply(browserInstructions)
  assert.equal(converted, false)
  const vm = await createVM(source)
  try {
    await previewVM(vm)
  } finally {
    vm.dispose()
  }
})
const old = `street("dots", "Dots", 3, "transaction", (fx) => {
  // Visual only
  fx.hide(1);
  fx.path("#123456", 1, 3, -40, 12, 2, 7);
  fx.ring("#112233", .3, 14)
  fx.dot("#456789", 1, 0, 0, 4, 5, 2);
  fx.burst("#345678", 1, 2)
  fx.at(.2)
  fx.line("#123456", 1, 4, 2, 5, 6, 2);
});`
test('an older reply converts once to reviewable TypeScript with the original timing across panes', async () => {
  const migrated = prepareReply(old)
  assert.equal(migrated.converted, true)
  assert.doesNotMatch(migrated.source, /street\(|fx\./)
  assert.match(migrated.source, /export default defineMod/)
  assert.deepEqual(
    prepareReply('Old answer\n' + fence + 'javascript\n' + old + '\n' + fence),
    migrated,
  )
  assert.deepEqual(prepareReply('Old answer\n' + old), migrated)
  assert.equal(prepareReply(migrated.source).converted, false)
  const vm = await createVM(migrated.source)
  try {
    assert.equal(vm.mod.id, 'dots')
    assert.deepEqual(restoreBrowserMod(vm.mod), vm.mod)
    let reads = 0
    async function tick(time, motion = true) {
      const results = []
      for (const id of [1, 2]) {
        results.push(
          await vm.send(
            {
              op: 'frame',
              id,
              prefs: {},
              frame: {
                time,
                chain: id === 1 ? 'eth' : 'btc',
                motion,
                offset: 0,
                origin: 0,
                scale: 1,
                height: 300,
                canvas: { clientWidth: 600 },
              },
            },
            async () => {
              reads++
              return JSON.stringify([
                { key: 'tx:test', kind: 'transaction', x: 110, y: 90, width: 20 },
              ])
            },
          ),
        )
      }
      return {
        hide: results.flatMap((r) => r.hide),
        ops: results.flatMap((r) => r.layers[0] ?? []).map((row) => row[0]),
      }
    }
    await tick(0)
    assert.deepEqual((await tick(2.99)).hide, [])
    assert.equal(reads, 0)
    const first = await tick(3)
    assert.deepEqual(first.hide, ['test'])
    assert.equal(reads, 1)
    assert.ok(first.ops.includes('moveTo'))
    assert.equal(first.ops.filter((op) => op === 'circle').length, 4)
    assert.equal((await tick(3.25)).ops.filter((op) => op === 'lineTo').length, 2)
    assert.deepEqual((await tick(4)).hide, [])
    assert.deepEqual(await tick(6, false), { hide: ['test'], ops: ['circle', 'stroke'] })
  } finally {
    vm.dispose()
  }
})
test('reject ambiguous or executable old replies before compilation', () => {
  for (const text of [
    old + '\nextra()',
    old + '\n' + old,
    old.replace('fx.hide(1)', 'fx.hide(1+2)'),
    old.replace('fx.hide(1)', 'window.alert(1)'),
    old.replace('fx.at(.2)', 'fx.at(500)'),
    old.replace('fx.hide(1)', 'fx.hide(42)'),
  ]) {
    assert.throws(() => prepareReply(text))
  }
})
