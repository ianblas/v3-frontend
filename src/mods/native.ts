import type { Extension, Preferences } from './sdk'
import { validateNeeds } from './services.mjs'
import { validate } from './manifest.mjs'
import type { Mod } from './types'
// Local build inputs only. Review the full folder before putting it here.
const files = import.meta.glob<Extension>('../../extensions/*/index.ts', {
  eager: true,
  import: 'default',
})
export const native = new Map<string, Extension>()
export const packaged: Mod[] = []
for (const [path, mod] of Object.entries(files)) {
  const id = mod.manifest.id
  const code = Object.keys(mod.hooks)
  const provides = Object.keys(mod.provide ?? {})
  validateNeeds(mod)
  if (mod.sceneApi !== undefined) {
    if (mod.sceneApi !== 1 || !provides.includes('txstreet.lane@1'))
      throw Error('Invalid lane scene API for ' + id)
    code.push('scene@1')
  }
  if (provides.length) code.push('services')
  for (const host of mod.hosts ?? []) {
    const u = new URL(host)
    if (!['https:', 'wss:'].includes(u.protocol) || u.origin !== host)
      throw Error('Declare a secure origin for ' + id)
  }
  if (!code.length || id !== path.split('/').at(-2) || native.has(id))
    throw Error('Invalid code mod ' + path)
  if ((mod.hooks.street || mod.hooks.fetchHead) && !mod.manifest.network)
    throw Error('Missing network for ' + id)
  if (mod.hooks.decodePool && !mod.manifest.provider) throw Error('Missing provider for ' + id)
  if (mod.hooks.theme && mod.hooks.theme.id !== id) throw Error('Theme id must match ' + id)
  // JSON metadata shares all normal validation. Only this module can supply hooks.
  const meta = mod.manifest
  validate(meta, true)
  native.set(id, mod)
  packaged.push({
    ...meta,
    code,
    hosts: mod.hosts,
    provides: provides.length ? provides : undefined,
    requires: mod.requires,
    optional: mod.optional,
    exclusive: mod.exclusive,
  })
}
export function preferences(mod: Extension, raw?: Preferences): Preferences {
  return Object.fromEntries(
    Object.entries(mod.settings ?? {}).map(([id, setting]) => {
      const value = raw?.[id]
      const valid =
        'choices' in setting
          ? typeof value === 'string' && setting.choices.includes(value)
          : typeof value === 'boolean'
      return [id, valid ? value! : setting.initial]
    }),
  )
}
