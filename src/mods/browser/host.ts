import type { Mod } from '../types'
import { prepareReply } from './reply.mjs'

const worker = () => new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
export function inspectReply(text: string, signal: AbortSignal): Promise<Mod> {
  const source = prepareReply(text)
  const w = worker()
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish('The extension did not load in time.'), 15000)
    function stop() {
      finish('Review canceled.')
    }
    function finish(error?: string, mod?: Mod) {
      clearTimeout(timeout)
      signal.removeEventListener('abort', stop)
      w.terminate()
      if (mod) resolve(mod)
      else reject(Error(error || 'Unable to load this module.'))
    }
    signal.addEventListener('abort', stop, { once: true })
    w.onerror = () => finish('Could not start the extension worker. Reload the page and try again.')
    w.onmessage = ({ data }) => finish(data.message, data.op === 'ready' ? data.mod : undefined)
    w.postMessage({ source })
  })
}
