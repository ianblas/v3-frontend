import { Container, Graphics } from 'pixi.js'
import type { Chain } from '../features'
import type { Layer, Running, SceneFrame } from './sdk'
import { statSource } from './stats.mjs'
// The scene owns each root and guarantees cleanup on disable, theme change,
// chain switch, renderer teardown, or a failed callback.
export function layers(scene: Container, chain: Chain) {
  const roots = new Map<
    string,
    {
      key: string
      factory: Running['hooks']['layer']
      root: Container
      layer?: Layer
      stats: ReturnType<typeof statSource>
    }
  >()
  function remove(id: string) {
    const instance = roots.get(id)
    if (!instance) return
    try {
      instance.layer?.dispose?.()
    } catch (e) {
      console.error('Layer cleanup', id, e)
    }
    instance.stats.dispose()
    instance.root.destroy({ children: true })
    roots.delete(id)
  }
  function sync(mods: Running[]) {
    for (const [id, old] of roots) {
      const mod = mods.find((m) => m.manifest.id === id)
      if (!mod || old.factory !== mod.hooks.layer || old.key !== JSON.stringify(mod.prefs))
        remove(id)
    }
    for (const mod of mods) {
      const id = mod.manifest.id
      if (roots.has(id) || !mod.hooks.layer) continue
      const root = new Container()
      root.eventMode = 'none'
      scene.addChild(root)
      try {
        roots.set(id, {
          key: JSON.stringify(mod.prefs),
          factory: mod.hooks.layer,
          root,
          stats: statSource(chain, mod.manifest),
          layer: mod.hooks.layer(root, chain, mod.prefs, () => root.addChild(new Graphics())),
        })
      } catch (e) {
        root.destroy({ children: true })
        console.error('Layer init', id, e)
      }
    }
  }
  let last: Running[] | undefined
  return {
    update(mods: Running[], frame: Omit<SceneFrame, 'stat'>) {
      if (last !== mods) {
        sync(mods)
        last = mods
      }
      for (const [id, instance] of roots)
        try {
          instance.layer?.update({ ...frame, stat: instance.stats.stat })
        } catch (e) {
          remove(id)
          console.error('Layer update', id, e)
        }
    },
    dispose() {
      for (const id of roots.keys()) remove(id)
    },
  }
}
