import { restoreBrowserMod } from './browser/contract.mjs'
import { collisions, maxEntries } from './manifest.mjs'
import { sourceURL } from './repository.mjs'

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
          sourceURL(input)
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
          if (origin !== 'bundled' && origin !== 'paste') sourceURL(origin)
          const mod = builtin || restoreBrowserMod(row.mod)
          // A promoted mod can keep its enabled state only if its payload matches.
          // Changed network permissions need a fresh decision, even for a release.
          const unchanged = !builtin || JSON.stringify(builtin) === JSON.stringify(row.mod)
          const approval =
            !builtin && typeof row.approval === 'string' && /^[a-f0-9]{64}$/.test(row.approval)
              ? row.approval
              : undefined
          const enabled =
            row.enabled === true &&
            unchanged &&
            (!!builtin || !!approval) &&
            !collisions(library.installed, mod).length
          library.installed.push({
            origin: builtin ? 'bundled' : origin,
            mod,
            enabled,
            ...(approval ? { approval } : {}),
          })
        } catch {
          /* Skip only the malformed installation. */
        }
      }
  } catch {}
  return library
}
