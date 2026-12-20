import { reducePacket } from './poolSync.mjs'
import type { Pool } from './mempool'

// One worker per active subscription. Polling stays on the page so visibility,
// cancellation and source changes still use the same lifecycle.
let previous: Pool | null = null
self.onmessage = ({ data: { buffer, chain, source, cursor } }) => {
  try {
    const packet = JSON.parse(new TextDecoder().decode(buffer))
    const { next, message } = reducePacket(
      cursor ? previous : null,
      packet,
      chain,
      source,
      Date.now(),
    )
    previous = next
    self.postMessage(message)
  } catch {
    previous = null
    self.postMessage(null)
  }
}
