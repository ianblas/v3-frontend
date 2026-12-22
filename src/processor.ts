import { relayBase } from './relayBase.mjs'
import type { Chain } from './features'
import { rate, unit } from './live'

let advertised: Promise<string[]> | undefined
export async function supports(feature: string) {
  advertised ??= fetch(relayBase + '/capabilities', { signal: AbortSignal.timeout(5000) })
    .then((r) => r.json())
    .then((r) => (Array.isArray(r.modules) ? r.modules : []))
    .catch(() => {
      advertised = undefined
      return []
    })
  return (await advertised).includes(feature)
}

// Request one delta after processing the preceding packet. On failure the
// regular HTTP poll can resume from exactly the same cursor.
export function poolSocket(chain: Chain | 'xmr', signal: AbortSignal) {
  let socket: WebSocket | undefined
  let retry = 0
  function close() {
    socket?.close()
    socket = undefined
  }
  signal.addEventListener('abort', close, { once: true })
  return async (cursor: number) => {
    if (
      Date.now() < retry ||
      !(await supports(chain === 'xmr' ? 'xmr-websocket' : 'pool-websocket')) ||
      signal.aborted
    )
      return
    try {
      const url = new URL(relayBase + '/stream/' + chain, location.href)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      if (!socket || socket.readyState >= 2) socket = new WebSocket(url)
      const ws = socket
      return await new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Delta timeout')), 8500)
        const fail = () => {
          clearTimeout(timer)
          reject(Error('Connection closed'))
        }
        ws.onclose = ws.onerror = fail
        ws.onmessage = (e) => {
          clearTimeout(timer)
          if (typeof e.data !== 'string') return fail()
          resolve(
            e.data.trim() === 'null' ? new Response(null, { status: 304 }) : new Response(e.data),
          )
        }
        const send = () => ws.send(String(cursor))
        if (ws.readyState === 1) send()
        else ws.onopen = send
      })
    } catch {
      close()
      retry = Date.now() + 60000
    }
  }
}

export type Point = { at: number; n: number; text: string }
export type Series = Record<string, Point[]>
function format(chain: Chain, key: string, n: number) {
  if (['base', 'high', 'median', 'fee', 'next', 'hour', 'half'].includes(key))
    return rate(n) + ' ' + unit(chain)
  const suffix: Record<string, string> = {
    age: 's ago',
    load: '%',
    gasDiff: '%',
    interval: ' s',
    vsize: ' MvB',
    bytes: ' kB',
    halving: ' blocks',
  }
  return (
    (key === 'height' ? '#' : '') +
    n.toLocaleString(undefined, { maximumFractionDigits: 3 }) +
    (suffix[key] ?? '')
  )
}
export async function historySeries(chain: Chain, range: string, signal: AbortSignal) {
  const result: Series = Object.create(null)
  if (!(await supports('series'))) return result
  const response = await fetch(relayBase + '/series/' + chain + '?range=' + range, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  })
  if (!response.ok) throw Error('History unavailable')
  const rows = await response.json()
  if (!Array.isArray(rows) || rows.length > 305) throw Error('Invalid history')
  for (const { at, values } of rows) {
    if (!Number.isSafeInteger(at) || at > Date.now() + 10000) continue
    for (const [key, n] of Object.entries(values)) {
      if (typeof n !== 'number' || !Number.isFinite(n) || !/^[a-zA-Z]+$/.test(key)) continue
      ;(result[key] ??= []).push({ at, n, text: format(chain, key, n) })
    }
  }
  return result
}
