import { writable } from 'svelte/store'

const limit = 16
const plain = (s, max) =>
  typeof s === 'string' &&
  s.length <= max &&
  s.trim().length > 0 &&
  !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s)

// Each layer owns its rows. Disposing a stale layer can't erase a replacement.
/** @typedef {{chain: string, id: string, name: string, label: string, value: string | number}} Stat */
const sources = new Set()
const rows = writable(/** @type {Stat[]} */ ([]))
export const modStats = { subscribe: rows.subscribe }
function publish() {
  rows.set([...sources.values()].flatMap((group) => [...group.values()]))
}
export function statSource(chain, { id, name }) {
  const group = new Map()
  let closed = false
  return {
    stat(label, value) {
      if (closed) return
      if (!plain(label, 48)) throw Error('Use a short stat label (1–48 characters).')
      if (value !== null && !Number.isFinite(value) && !plain(value, 80))
        throw Error('Use a finite number, short text (1–80 characters) or null for a stat.')
      if (group.get(label)?.value === value) return
      if (value === null) {
        if (!group.delete(label)) return
        if (!group.size) sources.delete(group)
      } else {
        if (group.size >= limit && !group.has(label)) throw Error('Use up to 16 stats per pane.')
        group.set(label, { chain, id, name, label, value })
        sources.add(group)
      }
      publish()
    },
    dispose() {
      closed = true
      if (sources.delete(group)) publish()
    },
  }
}
