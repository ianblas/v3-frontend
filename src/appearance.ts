import { derived, writable } from 'svelte/store'

// Shared records can be opened without mounting the visualizer or loading its settings.
const key = 'txstreet.appearance'
const light = writable(false)
export const logo = derived(light, (on) =>
  on ? '/art/logo_explorer.svg' : '/art/logo_darkmode.svg',
)
export const lightMode = { subscribe: light.subscribe }

function apply(on: boolean) {
  document.documentElement.dataset.appearance = on ? 'light' : 'dark'
  light.set(on)
}

export function syncAppearance() {
  try {
    apply(localStorage.getItem(key) === 'light')
  } catch {
    // A storage-restricted tab can still switch modes in memory.
  }
}

export function setLightMode(on: boolean) {
  apply(on)
  try {
    localStorage.setItem(key, on ? 'light' : 'dark')
  } catch {
    // Keep this page's selection even when storage is disabled.
  }
}

export function appearanceChanged(event: StorageEvent) {
  if (event.key === key || event.key === null) syncAppearance()
}

syncAppearance()
