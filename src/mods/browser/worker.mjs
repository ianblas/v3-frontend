import wasmLocation from '@jitl/quickjs-wasmfile-release-asyncify/wasm?url'
import { reviewSource } from './vm.mjs'

self.onmessage = async ({ data }) => {
  try {
    const mod = await reviewSource(data.source, wasmLocation)
    self.postMessage({ op: 'ready', mod })
  } catch (e) {
    self.postMessage({
      op: 'error',
      message: String(e?.message ?? 'Extension failed').slice(0, 400),
    })
  }
}
