import { browserExtension } from './browser/host'
import { resolveMods } from './services.mjs'
import { native, packaged, preferences } from './native'
import type { Running, Preferences } from './sdk'
import featuredJSON from '../../mods/featured.json'
import featuredCode from '../../extensions/featured.json'
const featured = [...featuredCode, ...featuredJSON]
import { writable, derived, get } from 'svelte/store'
import catalog from '../../mods/txstreet.json?raw'
import { parseCatalog, activate } from './manifest.mjs'
import { restore } from './library.mjs'
import type { Item, Mod } from './types'
const catalogMods: Mod[] = [...parseCatalog(catalog), ...packaged]
if (new Set(catalogMods.map((m) => m.id)).size !== catalogMods.length)
  throw Error('Duplicate bundled mod id')
export const isFeatured = (id: string) => featured.includes(id)
export const official = [
  ...featured.map((id) => catalogMods.find((m) => m.id === id)!),
  ...catalogMods.filter((m) => !isFeatured(m.id)),
]
const key = 'txstreet.mods.v1'
type Library = {
  installed: Item[]
  paused: boolean
  repos: string[]
  settings: Record<string, Preferences>
}
export const warning = writable('')
function read(): Library {
  try {
    return restore(localStorage.getItem(key), official)
  } catch {
    warning.set('Storage unavailable. Changes last until this tab closes.')
    return restore('', official)
  }
}
const state = writable(read(), (set) => {
  function sync(e: StorageEvent) {
    if (e.key === key || e.key === null) set(read())
  }
  window.addEventListener('storage', sync)
  return () => window.removeEventListener('storage', sync)
})
export const library = { subscribe: state.subscribe }
export const safeMode = new URLSearchParams(location.search).get('mods') === 'off'
const resolution = derived(state, (s) =>
  resolveMods(s.installed.filter((x) => x.enabled).map((x) => x.mod)),
)
export const suspended = derived(resolution, (r) => r.missing as Map<string, string[]>)
export const activeMods = derived([state, resolution], ([s, result]) =>
  safeMode || s.paused ? [] : (result.ready as Mod[]),
)
const local = new WeakMap<Mod, ReturnType<typeof browserExtension>>()
function implementation(mod: Mod) {
  if (!mod.source) return native.get(mod.id)
  if (!local.has(mod))
    local.set(
      mod,
      browserExtension(mod, (reason) => {
        queueMicrotask(() => {
          const item = get(state).installed.find((x) => x.mod.id === mod.id)
          if (item?.enabled && item.mod.source === mod.source) {
            disable(mod.id)
            warning.set(mod.name + ' disabled. ' + reason)
          }
        })
      }),
    )
  return local.get(mod)
}
export const running = derived([activeMods, state], ([mods, s]) =>
  mods.flatMap((m) => {
    const code = implementation(m)
    return code ? [{ ...code, prefs: preferences(code, s.settings[m.id]) } as Running] : []
  }),
)
export function configure(id: string, key: string, value: string | boolean) {
  const s = get(state),
    entry = s.installed.find((x) => x.mod.id === id),
    mod = entry && implementation(entry.mod)
  if (!mod) return
  commit({
    ...s,
    settings: { ...s.settings, [id]: preferences(mod, { ...s.settings[id], [key]: value }) },
  })
}
function commit(s: Library) {
  state.set(s)
  try {
    localStorage.setItem(key, JSON.stringify(s))
    warning.set('')
  } catch {
    warning.set('Storage full or blocked. Changes last until this tab closes.')
  }
}
export function saveRepo(input: string, remove = false) {
  const s = get(state)
  const list = s.repos.filter((r) => r !== input)
  if (!remove) list.unshift(input)
  if (list.length > 16) throw Error('Remove a saved repository first. The limit is 16.')
  commit({ ...s, repos: list })
}
export function install(item: Item, approved: string[]) {
  const s = get(state)
  const existing = s.installed.find((x) => x.mod.id === item.mod.id)
  if (existing && existing.origin !== item.origin)
    throw Error('A different source owns this mod ID.')
  if (official.some((m) => m.id === item.mod.id) && item.origin !== 'bundled')
    throw Error('Choose a different ID. This ID belongs to an official mod.')
  const installed: Item[] = activate(s.installed, item, approved)
  const missing = resolveMods(installed.filter((x) => x.enabled).map((x) => x.mod)).missing.get(
    item.mod.id,
  )
  if (missing) throw Error('Enable a provider for ' + missing.join(', ') + ' first.')
  commit({ ...s, installed })
}
export function disable(id: string, remove = false) {
  const s = get(state)
  commit({
    ...s,
    installed: s.installed
      .filter((x) => !remove || x.mod.id !== id)
      .map((x) => (x.mod.id === id ? { ...x, enabled: false } : x)),
  })
}
export function pause() {
  const s = get(state)
  commit({ ...s, paused: !s.paused })
}
