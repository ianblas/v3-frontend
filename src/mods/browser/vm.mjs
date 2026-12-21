import { transform } from 'sucrase'
import variant from '@jitl/quickjs-wasmfile-release-asyncify'
import { newVariant, newQuickJSAsyncWASMModuleFromVariant } from 'quickjs-emscripten-core'
import { browserMod, checkedFrame } from './contract.mjs'

// Serialized into QuickJS. No host objects, loaders, DOM or network are exposed.
function bootstrap() {
  const panes = new Map()
  function graphics() {
    const g = {
      commands: [],
      dirty: true,
      destroy() {
        this.clear()
      },
      clear() {
        this.commands = []
        this.dirty = true
        return this
      },
    }
    for (const name of [
      'moveTo',
      'lineTo',
      'circle',
      'ellipse',
      'rect',
      'roundRect',
      'quadraticCurveTo',
      'bezierCurveTo',
      'closePath',
      'fill',
      'stroke',
    ]) {
      g[name] = (...args) => {
        if (g.commands.length >= 1024) throw Error('Clear graphics before drawing the next frame.')
        g.dirty = true
        g.commands.push([name, ...args])
        return g
      }
    }
    g.poly = (points, closed = true) => {
      if (!Array.isArray(points) || points.length > 512) throw Error('Invalid polygon')
      for (let i = 0; i < points.length;) {
        const first = i === 0
        const v = points[i++]
        const [x, y] = typeof v === 'number' ? [v, points[i++]] : [v.x, v.y]
        if (first) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      if (closed) g.closePath()
      return g
    }
    return g
  }
  return (mod) => {
    if (!mod?.manifest)
      throw Error(
        'Put api, id, name, version, author and description inside manifest in defineMod({ manifest, hooks }).',
      )
    if (
      !mod.hooks ||
      typeof mod.hooks.layer !== 'function' ||
      Object.keys(mod.hooks).some((k) => k !== 'layer') ||
      Object.keys(mod).some((k) => !['manifest', 'settings', 'hooks'].includes(k))
    )
      throw Error(
        'Ask for a single defineMod({manifest, settings, hooks: {layer}}) module. Additional hooks and services need a reviewed frontend build.',
      )
    globalThis.__dispatch = ({ op, id, frame, prefs }) => {
      if (op === 'dispose') {
        panes.get(id)?.layer.dispose?.()
        panes.delete(id)
        return '{}'
      }
      if (!panes.has(id)) {
        const items = []
        const make = () => {
          if (items.length >= 8) throw Error('Use at most eight graphics objects.')
          const g = graphics()
          items.push(g)
          return g
        }
        const layer = mod.hooks.layer(
          { addChild: (g) => g, removeChild: (g) => g },
          frame.chain,
          prefs,
          make,
        )
        if (typeof layer?.update !== 'function')
          throw Error('hooks.layer must return an update method.')
        panes.set(id, { items, layer })
      }
      const { layer, items } = panes.get(id)
      const hide = []
      let targets
      frame.targets = () => (targets ??= JSON.parse(globalThis.__readTargets()))
      frame.hideTransaction = (id) => {
        if (hide.length < 64) hide.push(id)
      }
      frame.capture = () => undefined
      const value = layer.update(frame)
      if (value?.then) throw Error('Layer update must be synchronous.')
      return JSON.stringify({
        hide,
        layers: items.map((g) => {
          if (!g.dirty) return null
          g.dirty = false
          return g.commands
        }),
      })
    }
    return JSON.stringify({ manifest: mod.manifest, settings: mod.settings })
  }
}

export async function createVM(source, wasmLocation) {
  const code = transform(source, {
    transforms: ['typescript', 'imports'],
    disableESTransforms: true,
    filePath: 'index.ts',
  }).code
  const engine = await newQuickJSAsyncWASMModuleFromVariant(
    wasmLocation ? newVariant(variant, { wasmLocation }) : variant,
  )
  const vm = engine.newContext()
  let deadline = 0,
    read = null
  vm.runtime.setMemoryLimit(16 * 1024 * 1024)
  vm.runtime.setMaxStackSize(512 * 1024)
  vm.runtime.setInterruptHandler(() => performance.now() > deadline)
  const bridge = vm.newAsyncifiedFunction('targets', async () => {
    if (!read) return vm.newString('[]')
    const fn = read
    read = null
    const text = await fn()
    deadline = performance.now() + 40
    return vm.newString(text)
  })
  vm.setProp(vm.global, '__readTargets', bridge)
  bridge.dispose()
  async function run(script, ms) {
    deadline = performance.now() + ms
    const result = await vm.evalCodeAsync(script, 'index.ts', { type: 'global' })
    const handle = result.error ?? result.value
    try {
      if (result.error)
        throw Error(vm.dump(handle)?.message?.slice(0, 300) || 'Extension execution failed.')
      if (vm.typeof(handle) !== 'string') throw Error('Expected a synchronous module.')
      const text = vm.getString(handle)
      if (text.length > 131072) throw Error('Extension output too large.')
      return JSON.parse(text)
    } finally {
      handle.dispose()
    }
  }
  try {
    const info = await run(
      '(' +
        bootstrap.toString() +
        ')()((function(){const exports={};function require(id){if(id!=="../../src/mods/sdk"&&id!=="../../src/mods/sdk.ts")throw Error("Unsupported import "+id);return {defineMod:m=>m}};\n' +
        code +
        '\nreturn exports.default})())',
      200,
    )
    const mod = browserMod(source, info)
    return {
      mod,
      async send(msg, targets) {
        read = targets
        try {
          const data = await run(
            '__dispatch(JSON.parse(' + JSON.stringify(JSON.stringify(msg)) + '))',
            40,
          )
          return msg.op === 'dispose' ? data : checkedFrame(data)
        } finally {
          read = null
        }
      },
      dispose() {
        vm.dispose()
      },
    }
  } catch (e) {
    vm.dispose()
    throw e
  }
}

// Exercise setup, updates, target access and cleanup before saving anything.
// This interpreter is discarded. A live session always starts with fresh state.
export async function previewVM(vm) {
  const prefs = Object.fromEntries(Object.entries(vm.mod.controls).map(([k, v]) => [k, v.initial]))
  const objects = ['shop', 'transaction', 'block'].map((kind, i) => ({
    kind,
    key: ['shop:preview', 'tx:preview', 'block:100'][i],
    x: 90 + i * 100,
    y: 150,
    width: 32,
    height: 40,
    color: '#186699',
    nodes: [{ visible: true, renderable: true, alpha: 1, destroyed: false }],
  }))
  for (const time of [0, 0.1, 1, 5, 5.1, 10]) {
    for (const id of [1, 2]) {
      const frame = {
        chain: id === 1 ? 'eth' : 'btc',
        time,
        camera: 0,
        offset: 0,
        origin: (id - 1) * 400,
        scale: 1,
        mirrored: id === 2,
        height: 500,
        canvas: { clientWidth: 800, clientHeight: 500 },
        motion: time < 10,
        matrix: false,
        head: time
          ? { id: 'preview', height: 99, timestamp: 1700000000, limit: 100, used: 60 }
          : null,
      }
      await vm.send({ op: 'frame', id, frame, prefs }, async () =>
        JSON.stringify(time ? objects : []),
      )
    }
  }
  for (const id of [1, 2]) await vm.send({ op: 'dispose', id })
}
