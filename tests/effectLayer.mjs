import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

test('Street effects share one timer across panes and release temporary visibility changes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'txstreet-effect-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      outDir: dir,
      lib: { entry: 'src/mods/effectLayer.ts', formats: ['es'], fileName: () => 'layer.mjs' },
    },
  })
  const { effectLayer } = await import(pathToFileURL(join(dir, 'layer.mjs')))
  const layer = effectLayer(
    'street("marker","Marker",8,"transaction",fx=>{fx.path("#00ffff",1,2,-5,0,0,5,5,0);fx.hide(1)})',
  )
  const hidden = []
  let segments = 0,
    reads = 0
  const ink = new Proxy(
    {},
    {
      get: (_, key) => () => {
        if (key === 'lineTo') segments++
        return ink
      },
    },
  )
  const mount = () => layer({}, 'eth', {}, () => ink)
  const a = mount(),
    b = mount()
  const frame = {
    origin: 0,
    offset: 0,
    scale: 1,
    height: 400,
    motion: true,
    canvas: { clientWidth: 400 },
    targets() {
      reads++
      return [
        { kind: 'shop', key: 'shop:a', x: 90, y: 90, width: 20 },
        { kind: 'transaction', key: 'tx:offscreen', x: 20, y: 700, width: 20 },
        { kind: 'transaction', key: 'tx:alive', x: 20, y: 200, width: 20 },
      ]
    },
    hideTransaction(id) {
      hidden.push(id)
    },
  }
  function update(time) {
    hidden.length = 0
    a.update({ ...frame, time })
    b.update({ ...frame, time, origin: 400, mirrored: true })
    return [...hidden]
  }
  update(0)
  assert.deepEqual(update(7.99), [])
  assert.equal(reads, 0)
  assert.deepEqual(update(8), ['alive'])
  assert.ok(segments > 0)
  assert.deepEqual(update(8.5), ['alive'])
  assert.equal(reads, 1)
  assert.deepEqual(update(9), [])
  frame.motion = false
  segments = 0
  assert.deepEqual(update(16), ['alive'])
  assert.equal(segments, 0)
  a.dispose()
  b.dispose()
  const fresh = mount()
  hidden.length = 0
  fresh.update({ ...frame, time: 100 })
  assert.deepEqual(hidden, [])
  fresh.update({ ...frame, time: 108, targets: () => [] })
  assert.deepEqual(hidden, [])
  fresh.dispose()
})
