import wasmLocation from '@jitl/quickjs-wasmfile-release-asyncify/wasm?url'
import { createVM, previewVM } from './vm.mjs'

// One interpreter per extension, shared between panes. QuickJS suspends on a
// synchronous targets() call while the main thread supplies a fresh snapshot.
let vm, resume
let queue = Promise.resolve()
self.onmessage = ({ data }) => {
  if (data.op === 'targets') {
    resume?.(data.text)
    resume = undefined
    return
  }
  queue = queue
    .then(async () => {
      if (data.op === 'load') {
        vm = await createVM(data.source, wasmLocation)
        if (data.review) await previewVM(vm)
        self.postMessage({ op: 'ready', mod: vm.mod })
        return
      }
      const result = await vm.send(
        data,
        () =>
          new Promise((resolve) => {
            resume = resolve
            self.postMessage({ op: 'targets', id: data.id })
          }),
      )
      if (data.op === 'frame') self.postMessage({ op: 'draw', id: data.id, result })
    })
    .catch((e) =>
      self.postMessage({
        op: 'error',
        message: String(e?.message ?? 'Extension failed').slice(0, 400),
      }),
    )
}
