import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

test('Lightning Strike shares one timer across panes and releases its victim on time', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'txstreet-lightning-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      outDir: dir,
      lib: { entry: 'extensions/lightning/index.ts', formats: ['es'], fileName: () => 'storm.mjs' },
    },
  })
  const { default: mod } = await import(pathToFileURL(join(dir, 'storm.mjs')))
  const hidden = []
  let bolts = 0,
    reads = 0
  const ink = new Proxy(
    {},
    {
      get: (_, key) => () => {
        if (key === 'poly') bolts++
        return ink
      },
    },
  )
  const mount = () => mod.hooks.layer({}, 'eth', {}, () => ink)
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
  assert.deepEqual(update(4.99), [])
  assert.equal(reads, 0)
  assert.deepEqual(update(5), ['alive'])
  assert.ok(bolts > 0)
  assert.deepEqual(update(6), ['alive'])
  assert.equal(reads, 1)
  assert.deepEqual(update(9), [])
  frame.motion = false
  bolts = 0
  assert.deepEqual(update(10), ['alive'])
  assert.equal(bolts, 0)
  a.dispose()
  b.dispose()
  const fresh = mount()
  hidden.length = 0
  fresh.update({ ...frame, time: 100 })
  assert.deepEqual(hidden, [])
  fresh.update({ ...frame, time: 105, targets: () => [] })
  assert.deepEqual(hidden, [])
  fresh.dispose()
})
