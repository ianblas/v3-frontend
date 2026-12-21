import { validate } from '../manifest.mjs'
import { validateNeeds } from '../services.mjs'

// Also serialized into the isolated reviewer. Do not call a hook to discover it.
export function describe(mod) {
  if (!mod?.manifest || !mod.hooks || typeof mod.hooks !== 'object')
    throw Error('Use defineMod({ manifest, hooks }).')
  for (const [key, fn] of Object.entries(mod.hooks))
    if (key !== 'theme' && typeof fn !== 'function') throw Error('Expected a function for ' + key)
  if ('theme' in mod.hooks && mod.hooks.theme?.id !== mod.manifest.id)
    throw Error('The theme id must match the mod id.')
  for (const [key, service] of Object.entries(mod.provide ?? {}))
    if (key.startsWith('txstreet.') && typeof service !== 'function')
      throw Error('Expected a function for ' + key)
  return {
    ...mod.manifest,
    code: Object.keys(mod.hooks),
    controls: mod.settings ?? {},
    provides: Object.keys(mod.provide ?? {}),
    requires: mod.requires ?? [],
    optional: mod.optional ?? [],
    exclusive: mod.exclusive ?? [],
    hosts: mod.hosts ?? [],
    sceneApi: mod.sceneApi,
  }
}

const hooks = new Set([
  'rank',
  'estimateGas',
  'fetchHead',
  'decodePool',
  'theme',
  'layer',
  'decoration',
  'start',
  'toolbar',
  'overlay',
  'record',
  'settings',
  'app',
  'tool',
  'street',
  'preview',
])
export function browserMod(source, info) {
  if (typeof source !== 'string' || !source.length || source.length > 98304)
    throw Error('Invalid extension source.')
  const {
    code,
    controls: settings = {},
    provides = [],
    requires = [],
    optional = [],
    exclusive = [],
    hosts = [],
    sceneApi,
    ...manifest
  } = info
  validate(manifest)
  for (const list of [code, provides, requires, optional, exclusive, hosts])
    if (
      !Array.isArray(list) ||
      list.length > 64 ||
      list.some((x) => typeof x !== 'string') ||
      new Set(list).size !== list.length
    )
      throw Error('Invalid hook, service or host list.')
  if (!code.every((k) => hooks.has(k)) || (!code.length && !provides.length))
    throw Error('Use a documented hook or provide a service.')
  validateNeeds({
    provide: Object.fromEntries(provides.map((k) => [k, true])),
    requires,
    optional,
    exclusive,
  })
  for (const host of hosts) {
    const url = new URL(host)
    if (!['https:', 'wss:'].includes(url.protocol) || url.origin !== host)
      throw Error('Declare secure origins in hosts.')
  }
  if (sceneApi !== undefined && (sceneApi !== 1 || !provides.includes('txstreet.lane@1')))
    throw Error('Invalid lane scene API.')
  if ((code.includes('street') || code.includes('fetchHead')) && !manifest.network)
    throw Error('Declare the network in manifest.network.')
  if (code.includes('decodePool') && !manifest.provider) throw Error('Declare manifest.provider.')
  if (
    !settings ||
    typeof settings !== 'object' ||
    Array.isArray(settings) ||
    Object.keys(settings).length > 24
  )
    throw Error('Invalid extension settings.')
  const controls = {}
  for (const [key, s] of Object.entries(settings)) {
    if (
      !/^[a-zA-Z][\w-]{0,39}$/.test(key) ||
      Object.hasOwn(Object.prototype, key) ||
      !s ||
      typeof s.label !== 'string' ||
      s.label.length > 80
    )
      throw Error('Invalid setting name or label.')
    const { initial, label, choices } = s
    if (typeof initial === 'boolean' && choices === undefined) controls[key] = { initial, label }
    else if (
      Array.isArray(choices) &&
      choices.length <= 32 &&
      choices.every((x) => typeof x === 'string' && x.length <= 60) &&
      choices.includes(initial)
    )
      controls[key] = { initial, label, choices }
    else throw Error('Use a boolean or a list of choices for ' + key + '.')
  }
  return {
    ...manifest,
    code: [...code, ...(provides.length ? ['services'] : []), ...(sceneApi ? ['scene@1'] : [])],
    source,
    controls,
    provides,
    requires,
    optional,
    exclusive,
    hosts,
  }
}

export function restoreBrowserMod({ source, code, ...info }) {
  return browserMod(source, {
    ...info,
    code: code.filter((k) => k !== 'services' && k !== 'scene@1'),
    sceneApi: code.includes('scene@1') ? 1 : undefined,
  })
}

export function replacements(mod) {
  return [
    ...(mod.provides ?? []).filter((k) => k.startsWith('txstreet.')),
    ...(mod.code ?? []).filter((k) => ['rank', 'estimateGas', 'theme'].includes(k)),
  ]
}

// Pin the user's decision to this exact source, origin, permissions and runtime.
// A saved mod from the former interpreter has no direct-access approval.
export async function approvalFor(mod, origin) {
  const data = new TextEncoder().encode(JSON.stringify(['direct-v1', origin, mod]))
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}
