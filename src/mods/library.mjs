import { restoreBrowserMod } from './browser/contract.mjs'
import { validate, collisions, maxEntries } from './manifest.mjs'
import { catalogURL } from './repository.mjs'

// A saved badge is never proof of origin. Rebuild bundled entries from this release.
export function restore(raw, official) {
  const library = { installed: [], paused: false, repos: [], settings: {} }
  try {
    const data = JSON.parse(raw)
    library.paused = data.paused === true
    if (data.settings && typeof data.settings === 'object') library.settings = data.settings
    if (Array.isArray(data.repos))
      for (const input of data.repos.slice(0, 16)) {
        try {
          catalogURL(input)
          if (!library.repos.includes(input)) library.repos.push(input)
        } catch {}
      }
    if (Array.isArray(data.installed))
      for (const row of data.installed.slice(0, maxEntries)) {
        try {
          const { origin } = row
          const builtin = official.find((m) => m.id === row.mod.id)
          if (library.installed.some((x) => x.mod.id === row.mod.id)) continue
          if (origin === 'bundled' && !builtin) continue
          if (origin !== 'bundled' && origin !== 'local' && origin !== 'paste') catalogURL(origin)
          const mod =
            builtin || (origin === 'paste' ? restoreBrowserMod(row.mod) : validate(row.mod))
          // A promoted mod can keep its enabled state only if its payload matches.
          // Changed network permissions need a fresh decision, even for a release.
          const unchanged = !builtin || JSON.stringify(builtin) === JSON.stringify(row.mod)
          const enabled =
            row.enabled === true && unchanged && !collisions(library.installed, mod).length
          library.installed.push({ origin: builtin ? 'bundled' : origin, mod, enabled })
        } catch {
          /* Skip only the malformed installation. */
        }
      }
  } catch {}
  return library
}
export function matches(v, rider, seed) {
  return (
    seed % (v.oneIn ?? 1) === 0 &&
    rider.fee >= (v.minimumFee ?? 0) &&
    rider.size >= (v.minimumSize ?? 0)
  )
}
export function effects(visual) {
  const result = {}
  for (const key of ['ring', 'tint'])
    if (visual[key]) result[key] = parseInt(visual[key].slice(1), 16)
  if (visual.scale) result.scale = visual.scale
  if (visual.companion) result.companion = visual.companion
  return result
}
