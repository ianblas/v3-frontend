import test from 'node:test'
import assert from 'node:assert/strict'
import { lightningExample, parseEffect } from '../src/mods/effects.mjs'
import { chatPrompt, repairPrompt, launchURL, assistants } from '../src/mods/prompts.mjs'
import { pastedMod, parseCatalog, conflicts } from '../src/mods/manifest.mjs'
import { restore } from '../src/mods/library.mjs'
import { creatorGuide } from '../scripts/guide.mjs'

test('the example in the portable prompt is installable without GitHub or a checkout', () => {
  const prompt = chatPrompt(
    'Every five seconds, strike one random visible person with lightning and make them disappear for four seconds.',
  )
  assert.ok(prompt.includes(lightningExample))
  assert.ok(creatorGuide().includes(lightningExample))
  for (const a of assistants.filter((a) => a.query))
    assert.equal(new URL(launchURL(a, prompt)).searchParams.get('q'), prompt)
  const answer =
    'First draft:\n```ts\nimport {defineMod} from "sdk"\n```\nPaste this:\n```js\n' +
    lightningExample +
    '\n```\n'
  const mod = pastedMod(answer)
  assert.deepEqual(pastedMod(lightningExample), mod)
  assert.equal(mod.id, 'lightning-vanish')
  assert.deepEqual(parseCatalog(JSON.stringify({ mods: [mod] })), [mod])
  const installed = [{ origin: 'local', mod, enabled: true }]
  assert.deepEqual(restore(JSON.stringify({ installed }), []).installed, installed)
  assert.equal(conflicts(mod, { provides: ['txstreet.lane@1'] }).length, 1)
  assert.match(
    repairPrompt('Lightning', 'old reply', 'example error'),
    /example error[\s\S]*old reply/,
  )
})

test('only bounded literal drawing instructions can pass review or restore', () => {
  const m = pastedMod(lightningExample)
  for (const effect of [
    'import {defineMod} from "../sdk"',
    lightningExample + 'alert(1)',
    lightningExample.repeat(2),
    ...[
      'fx.hide(6)',
      'fx.hide(1/0)',
      'fx.hide(window)',
      'fx.at(2);fx.hide(4)',
      'fx.burst("#ffff00",1,33)',
      'fx.dot("#ff0000",1,0,0,0,999,4)',
      'fx.hide(1);'.repeat(25),
      'fx.__proto__()',
      'fx.bolt("red",1)',
      'fx.at(1)',
      'fetch("https://example.org")',
      'while(true){}',
    ].map(
      (x) => 'street("lightning-vanish","Lightning Vanish",5,"transaction", fx => {' + x + '});',
    ),
    lightningExample.replace('transaction', 'shop'),
    lightningExample.replace('5, "transaction"', '0, "transaction"'),
  ]) {
    assert.throws(() => pastedMod(effect))
    assert.throws(() => parseCatalog(JSON.stringify({ ...m, effect })))
    assert.equal(
      restore(
        JSON.stringify({ installed: [{ mod: { ...m, effect }, origin: 'local', enabled: true }] }),
        [],
      ).installed.length,
      0,
    )
  }
  assert.throws(() =>
    parseCatalog(
      JSON.stringify({
        ...m,
        provider: { relay: 'https://example.org', source: 'abc', pollMs: 2000 },
      }),
    ),
  )
  assert.throws(() => parseCatalog(JSON.stringify({ ...m, id: 'fake-id' })))
})
test('timed drawing instructions support multiple phases, literal paths and colors', () => {
  const effect = `street('fireworks', 'Shop fireworks', 8, 'shop', (fx) => {
  fx.dot('#00ffff',.5,0,0,0,-80,4)
  fx.at(.5)
  fx.burst('#ffaa00',1,20);
  fx.line('#00ffaa',2,-3,0,2,7,2)
 })`
  const plan = parseEffect(pastedMod(effect).effect)
  assert.deepEqual(
    plan.cues.map((x) => x.start),
    [0, 0.5, 0.5],
  )
  assert.equal(plan.cues[1].color, 0xffaa00)
})
