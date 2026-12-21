import type { Mod } from './types'
export function download(mod: Mod) {
  if (!mod.source) return
  const blob = new Blob([mod.source + '\n'], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'index.ts'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
