import { collisions } from './manifest.mjs'

const streets = /^\/v\/(?:eth|btc|ltc)(?:-(?:eth|btc|ltc))?\/?$/

export function playPath(id, path) {
  const street = streets.test(path) ? path : '/v/eth-btc'
  return street + '?play=' + encodeURIComponent(id)
}

// Only the build's opt-in catalog can supply executable code. Never resolve a URL
// against local installations, remote repositories or arbitrary module paths.
export function playRequest(url, catalog, library) {
  const ids = url.searchParams.getAll('play')
  if (!ids.length || !streets.test(url.pathname) || url.searchParams.getAll('mods').includes('off'))
    return {}
  const mod = ids.length === 1 && catalog.find((item) => item.id === ids[0])
  if (!mod) return { error: 'This game is unavailable in this version of TxStreet.' }
  if (library.paused) return { error: 'Resume mods in the library to play ' + mod.name + '.' }
  const blocked = collisions(library.installed, mod)
  if (blocked.length)
    return {
      error:
        'To play ' + mod.name + ', disable ' + blocked.map((m) => m.name).join(', ') + ' in Mods.',
    }
  return { mod }
}

// A link nominates a game. Only the current tab's confirmation starts it.
// Discard consent on exit, conflict, pause, or a different invitation.
export function playSession() {
  let active
  let pending
  return {
    read(request) {
      if (request.mod && active === request.mod) return request
      active = undefined
      pending = request.mod
      return pending ? { invitation: pending } : request
    },
    confirm(mod) {
      if (!pending || mod !== pending) return false
      active = pending
      pending = undefined
      return true
    },
  }
}
