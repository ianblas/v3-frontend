// A follow decorates its inspector. Prefer the address inspector when both
// a project and a separate address window are open for the same contract.
export function followKey(chain, id, windows) {
  const prefix = chain + ':'
  const ref = id.toLowerCase()
  if (ref.length !== 42) return prefix + 'tx:' + ref
  const address = prefix + 'address:' + ref
  const house = prefix + 'house:' + ref
  return !windows.has(address) && windows.has(house) ? house : address
}

// Reserve space for the active window, then recent windows and pins.
// Count pinned transactions only once, even when their inspector is open.
export function dockLayout(width, stack, front, tasks, pins) {
  const entries = new Set([...pins, ...tasks])
  const order = [...new Set([front, ...stack.slice().reverse(), ...pins, ...tasks])].filter((k) =>
    entries.has(k),
  )
  const widthOf = (k) => (pins.has(k) ? 222 : 179)
  const available = width
  const total = order.reduce((n, k) => n + widthOf(k), 0)
  let room = available - (total > available ? 100 : 0)
  const shown = new Set()
  for (const key of order) {
    if (shown.size && widthOf(key) > room) break
    shown.add(key)
    room -= widthOf(key)
  }
  return { shown, more: entries.size - shown.size }
}
