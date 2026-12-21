import { playRequest, playSession } from './play.mjs'
import { resolveMods } from './services.mjs'
import { native, packaged, preferences } from './native'
import type { Extension, Running, Preferences } from './sdk'
import featured from '../../extensions/featured.json'
import { writable, derived, get } from 'svelte/store'
import { activate } from './manifest.mjs'
import { restore } from './library.mjs'
import type { Item, Mod } from './types'
export const isFeatured = (id: string) => featured.includes(id)
export const official = [
  ...featured.map((id) => packaged.find((m) => m.id === id)!),
  ...packaged.filter((m) => !isFeatured(m.id)),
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
const state = writable(read(), (_, update) => {
  function sync(e: StorageEvent) {
    if (e.key !== key && e.key !== null) return
    const next = read()
    // Preserve loaded modules across unrelated edits from another tab.
    update((previous) => {
      for (const row of next.installed) {
        if (!row.mod.source || !row.enabled) continue
        const prior = previous.installed.find((x) => x.mod.id === row.mod.id)
        if (
          prior?.enabled &&
          prior.origin === row.origin &&
          prior.approval === row.approval &&
          JSON.stringify(prior.mod) === JSON.stringify(row.mod)
        )
          row.mod = prior.mod
      }
      return next
    })
  }
  window.addEventListener('storage', sync)
  return () => window.removeEventListener('storage', sync)
})
export const library = { subscribe: state.subscribe }
export const safeMode = new URLSearchParams(location.search).getAll('mods').includes('off')
const playable = packaged.filter((mod) => native.get(mod.id)?.play)
const link = writable(location.href, (set) => {
  const sync = () => set(location.href)
  sync()
  window.addEventListener('popstate', sync)
  window.addEventListener('txstreetroute', sync)
  return () => {
    window.removeEventListener('popstate', sync)
    window.removeEventListener('txstreetroute', sync)
  }
})
const session = playSession()
const consent = writable(0)
type Game = { invitation?: Mod; mod?: Mod; error?: string }
export const game = derived([link, state, consent], ([href, s]): Game =>
  safeMode ? {} : session.current(new URL(href), playable, s),
)
export function playHere(id: string) {
  if (safeMode || manager) return
  const request = session.start(id, playable, get(state))
  if (!request.mod) {
    warning.set(request.error ?? 'This game is unavailable.')
    return
  }
  clearPlayLink()
  consent.update((value) => value + 1)
}
export function confirmGame(mod: Mod) {
  const request: Game = playRequest(new URL(location.href), playable, get(state))
  if (get(game).invitation !== mod || request.mod !== mod) return
  if (session.confirm(mod)) consent.update((value) => value + 1)
}
export function exitGame() {
  session.stop()
  clearPlayLink()
  consent.update((value) => value + 1)
}
function clearPlayLink() {
  const url = new URL(location.href)
  if (!url.searchParams.has('play')) return
  url.searchParams.delete('play')
  history.replaceState(history.state, '', url)
  window.dispatchEvent(new Event('txstreetroute'))
}
const manager = location.pathname.replace(/\/$/, '') === '/mods'
const loaded = new WeakMap<Mod, Extension>()
function implementation(mod: Mod): Extension | undefined {
  if (!mod.source) return native.get(mod.id)
  // Keep the standalone manager available even if a mod breaks the street.
  if (manager) return { manifest: mod, hooks: {}, settings: mod.controls }
  return loaded.get(mod)
}

const resolution = derived(
  state,
  (s, set: (result: ReturnType<typeof resolveMods>) => void) => {
    const enabled = s.installed.filter((x) => x.enabled)
    const result = resolveMods(enabled.map((x) => x.mod))
    const missing = enabled.filter(
      (x) => x.mod.source && !loaded.has(x.mod) && result.ready.includes(x.mod),
    )
    if (safeMode || manager || s.paused || !missing.length) {
      set(result)
      return
    }
    let canceled = false
    // Resolve providers and consumers together, including after cross-tab changes.
    set(resolveMods(enabled.filter((x) => !x.mod.source || loaded.has(x.mod)).map((x) => x.mod)))
    void (async () => {
      // A missing deployment chunk is a host failure. Keep approvals and enabled
      // flags intact so a reload can retry without reinstalling any mod.
      let loader: typeof import('./browser/direct.mjs')
      try {
        loader = await import('./browser/direct.mjs')
      } catch {
        if (!canceled)
          warning.set(
            'TxStreet could not load the mod engine. Save your work and reload this tab. Your mods are still installed.',
          )
        return
      }
      for (const item of missing) {
        if (canceled) return
        try {
          const extension = await loader.loadApproved(item, () => !canceled)
          if (canceled) return
          loaded.set(item.mod, extension)
        } catch (e) {
          if (canceled) return
          disable(item.mod.id)
          warning.set(
            item.mod.name +
              ' disabled. ' +
              (e instanceof Error ? e.message : 'Reload and review the mod.'),
          )
          return
        }
      }
      if (!canceled) set(result)
    })()
    return () => {
      canceled = true
    }
  },
  resolveMods([]),
)
export const suspended = derived(resolution, (r) => r.missing as Map<string, string[]>)
// A play link is temporary. Keep it out of commits, even when unrelated preferences change.
export const activeMods = derived([state, resolution, game], ([s, result, request]) => {
  if (safeMode || s.paused) return []
  const mods = result.ready as Mod[]
  const extra = request.mod
  if (!extra || mods.some((m) => m.id === extra.id)) return mods
  return resolveMods([...mods, extra]).ready as Mod[]
})
export const running = derived([activeMods, state], ([mods, s]) =>
  mods.flatMap((m) => {
    const code = implementation(m)
    return code ? [{ ...code, prefs: preferences(code, s.settings[m.id]) } as Running] : []
  }),
)
// Defer until the current Svelte/Pixi update is complete. A late error must
// never disable a newer installation of the same ID.
export function modFailure(mod: Running, phase: string, error: unknown) {
  console.error('Mod ' + phase, mod.manifest.id, error)
  queueMicrotask(() => {
    if (
      !get(running).some(
        (current) => current.hooks === mod.hooks && current.manifest.id === mod.manifest.id,
      )
    )
      return
    disable(mod.manifest.id)
    const reason = error instanceof Error ? error.message.slice(0, 180) : 'Check the mod source.'
    warning.update((prior) =>
      [prior, mod.manifest.name + ' disabled during ' + phase + '. ' + reason]
        .filter(Boolean)
        .join(' '),
    )
  })
}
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
  if (item.mod.source && !item.approval) throw Error('Review this extension first.')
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
  if (get(game).mod?.id === id) exitGame()
  const s = get(state)
  const settings = { ...s.settings }
  if (remove) delete settings[id]
  commit({
    ...s,
    settings,
    installed: s.installed
      .filter((x) => !remove || x.mod.id !== id)
      .map((x) => (x.mod.id === id ? { ...x, enabled: false } : x)),
  })
}
export function pause() {
  const s = get(state)
  commit({ ...s, paused: !s.paused })
}
