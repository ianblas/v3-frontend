import { derived } from 'svelte/store'
import { running } from './store'
import { observe } from '../live'
import { observePool, forecast } from '../mempool'
import { seating, streetInventory } from '../seating.mjs'
import { reconcilePool } from '../projections.mjs'
import { compose } from './services.mjs'
import type { Core, Services } from './sdk'
export const defaults: Core = {
  'txstreet.blocks@1': observe,
  'txstreet.pool@1': observePool,
  'txstreet.reconcile@1': reconcilePool,
  'txstreet.forecast@1': forecast,
  'txstreet.inventory@1': streetInventory,
  'txstreet.seating@1': seating,
  'txstreet.route@1': () => undefined,
  'txstreet.lane@1': undefined,
}
export const services = derived(running, (mods) => compose(mods, defaults) as Services)
export const session = derived(running, (mods) =>
  JSON.stringify(mods.filter((m) => m.provide).map((m) => [m.manifest.id, m.prefs])),
)
