// Hold display data only. A failed worker or missing delta always resets the wire cursor.
export function poolContinuity(chain, send, clock = globalThis) {
  let last = null
  let headId
  let expiry
  function clear() {
    clock.clearTimeout(expiry)
    expiry = undefined
    last = null
  }
  function accept(pool) {
    clear()
    if (chain === 'btc' || (chain === 'eth' && pool.headId && pool.at)) last = pool
    send(pool)
  }
  function head(id) {
    headId = id
    if (expiry !== undefined && last?.headId !== id) {
      clear()
      send(null)
    }
  }
  function lost() {
    if (!last) return send(null)
    if (expiry !== undefined) return
    let remaining = 60000
    if (chain === 'eth') {
      remaining = 12000 - Math.max(0, Date.now() - last.at)
      if (last.headId !== headId || !(remaining > 0)) {
        clear()
        return send(null)
      }
    }
    expiry = clock.setTimeout(() => {
      clear()
      send(null)
    }, remaining)
    send({ ...last, stream: false, reconnecting: true })
  }
  return { accept, lost, clear, head }
}
