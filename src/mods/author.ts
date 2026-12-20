import type { Mod } from './types'
export function download(mod: Mod, repository = false) {
  const blob = new Blob([JSON.stringify(repository ? { mods: [mod] } : mod, null, 2) + '\n'], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = repository ? 'txstreet.json' : mod.id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
