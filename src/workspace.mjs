import { venues } from './venues.mjs'
import { addressFor } from './search.mjs'
export const workspaceKey = 'lab-workspace-v1'
export function windowName(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 80) : ''
}
function rect(r) {
  if (!r || ![r.x, r.y, r.w, r.h].every(Number.isFinite) || r.w <= 0 || r.h <= 0) return
  return { x: r.x, y: r.y, w: r.w, h: r.h }
}
// Only accept keys we can turn back into a specific inspector. Never
// deserialize a URL, a provider or a copy of the pending feed from storage.
export function windowTarget(key) {
  if (typeof key !== 'string' || key.length > 260) return
  const [chain, kind, id, tab = '', source, ...extra] = key.split(':')
  if (chain === 'xmr' && /^xmr:data:[A-Za-z0-9_~]{1,40}$/.test(key))
    return { chain, initial: '', tab: '', house: '', blockId: '', data: id }
  if (!['eth', 'btc', 'ltc', 'bch'].includes(chain) || !id || extra.length) return
  const target = { chain, initial: '', tab: '', house: '', blockId: '' }
  const address = /^0x[a-f0-9]{40}$/
  const hash = /^[a-zA-Z0-9_-]{1,80}$/
  if (
    kind === 'block' &&
    hash.test(id) &&
    (['Overview', 'Transactions', 'Stats', 'Following'].includes(tab) || address.test(tab)) &&
    source === undefined
  )
    return { ...target, blockId: id, tab }
  if (kind === 'pool' && hash.test(id) && /^\d+$/.test(tab) && (!source || hash.test(source)))
    return target
  if (key !== [chain, kind, id].join(':')) return
  if (kind === 'data' && /^[A-Za-z0-9_~]{1,40}$/.test(id)) return { ...target, data: id }
  if (kind === 'address' && addressFor(chain, id) === id) return { ...target, address: id }
  if (
    kind === 'house' &&
    (chain === 'eth'
      ? id === 'directory' || address.test(id)
      : venues[chain].some((v) => v.id === id))
  )
    return { ...target, house: id }
  if (kind === 'tx' && (chain === 'eth' ? /^0x[a-f0-9]{64}$/ : /^[a-f0-9]{64}$/).test(id))
    return { ...target, initial: id }
  if (kind === 'bus' && /^h[1-9]\d{0,14}$/.test(id))
    return { ...target, height: Number(id.slice(1)) }
  if (kind === 'bus' && /^(0|[1-9]\d?)$/.test(id)) return { ...target, initial: 'bus:' + id }
}
export function loadWorkspace(read = () => localStorage.getItem(workspaceKey)) {
  const windows = []
  let settings = 'Display'
  try {
    const saved = JSON.parse(read())
    if (saved?.settings === 'Features') settings = 'Mods'
    else if (['Data', 'Mods', 'Display'].includes(saved?.settings)) settings = saved.settings
    const seen = new Set()
    if (Array.isArray(saved?.windows))
      for (const w of saved.windows) {
        // Older workspaces opened the chain list as a tab on a block.
        const originalKey =
          typeof w?.key === 'string'
            ? w.key.replace(/^((?:eth|btc|ltc|bch):block:[^:]+):Blocks$/, '$1:Transactions')
            : w?.key
        const key =
          typeof originalKey === 'string'
            ? originalKey.replace(
                /^network:xmr~data\/(Stats|Blocks|Transactions|Pending|TPS)$/,
                (_, section) => 'xmr:data:' + (section === 'TPS' ? 'Confirmed_TPS' : section),
              )
            : originalKey
        if (seen.has(key)) continue
        const target = windowTarget(key)
        if (
          !['settings', 'mods'].includes(key) &&
          !/^network:xmr~block\/[a-f0-9]{64}$/.test(key) &&
          !/^network:[a-z][a-z0-9]{1,9}(?:~(?:height\/\d{1,16}|tx\/(?:[A-Za-z0-9._-]|%3A){1,160}|shop\/[a-z][a-z0-9-]{0,39}|data\/(?:Stats|Blocks|Transactions|TPS|Pending)))?$/.test(
            key,
          ) &&
          !/^tool:[a-z][a-z0-9-]{0,39}$/.test(key) &&
          !target
        )
          continue
        seen.add(key)
        const bounds = rect(w.rect)
        windows.push({
          key,
          target,
          minimized: w.minimized === true,
          name: windowName(w.name),
          height:
            target && 'height' in target
              ? target.height
              : key.includes(':block:') && Number.isSafeInteger(w.height) && w.height >= 0
                ? w.height
                : undefined,
          geometry: bounds ? { rect: bounds, previous: rect(w.previous) } : undefined,
        })
      }
  } catch {}
  return { windows, settings }
}
