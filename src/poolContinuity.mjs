// Hold display data only. A failed worker or missing delta always resets the wire cursor.
export function poolContinuity(chain, send, clock = globalThis) {
  let last = null
  let expiry
  function clear() {
    clock.clearTimeout(expiry)
    expiry = undefined
    last = null
  }
  function accept(pool) {
    clear()
    if (chain === 'btc') last = pool
    send(pool)
  }
  function lost() {
    if (!last) return send(null)
    if (expiry !== undefined) return
    expiry = clock.setTimeout(() => {
      clear()
      send(null)
    }, 60000)
    send({ ...last, stream: false, reconnecting: true })
  }
  return { accept, lost, clear }
}
