import variant from '@jitl/quickjs-wasmfile-release-asyncify'
import { newVariant, newQuickJSAsyncWASMModuleFromVariant } from 'quickjs-emscripten-core'
import { browserMod, describe } from './contract.mjs'
import { compile } from './compile.mjs'

// Review runs only in a disposable interpreter. No page, storage, network or host callbacks.
export async function reviewSource(source, wasmLocation) {
  const code = compile(source)
  const engine = await newQuickJSAsyncWASMModuleFromVariant(
    wasmLocation ? newVariant(variant, { wasmLocation }) : variant,
  )
  const vm = engine.newContext()
  try {
    vm.runtime.setMemoryLimit(16 * 1024 * 1024)
    vm.runtime.setMaxStackSize(512 * 1024)
    const deadline = performance.now() + 200
    vm.runtime.setInterruptHandler(() => performance.now() > deadline)
    const result = await vm.evalCodeAsync(
      'JSON.stringify((' + describe.toString() + ')((function(){\n' + code + '\n})()))',
      'index.ts',
      { type: 'global' },
    )
    const handle = result.error ?? result.value
    try {
      if (result.error)
        throw Error(vm.dump(handle)?.message?.slice(0, 300) || 'Extension review failed.')
      const text = vm.getString(handle)
      if (text.length > 65536) throw Error('Extension metadata too large.')
      return browserMod(source, JSON.parse(text))
    } finally {
      handle.dispose()
    }
  } finally {
    vm.dispose()
  }
}
