import { Container, Graphics } from 'pixi.js'
import type { Chain } from '../features'
import type { Layer, Running, SceneFrame } from './sdk'
// The scene owns each root and guarantees cleanup on disable, theme change,
// chain switch, renderer teardown, or a failed callback.
export function layers(scene: Container, chain: Chain) {
  const roots = new Map<string, { key: string; root: Container; layer?: Layer }>()
  function remove(id: string) {
    const instance = roots.get(id)
    if (!instance) return
    try {
      instance.layer?.dispose?.()
    } catch (e) {
      console.error('Layer cleanup', id, e)
    }
    instance.root.destroy({ children: true })
    roots.delete(id)
  }
  const identity = (mod: Running) => JSON.stringify([mod.prefs, mod.manifest.effect])
  function sync(mods: Running[]) {
    for (const [id, old] of roots) {
      const mod = mods.find((m) => m.manifest.id === id)
      if (!mod || old.key !== identity(mod)) remove(id)
    }
    for (const mod of mods) {
      const id = mod.manifest.id
      if (roots.has(id) || !mod.hooks.layer) continue
      const root = new Container()
      root.eventMode = 'none'
      scene.addChild(root)
      try {
        roots.set(id, {
          key: identity(mod),
          root,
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
    update(mods: Running[], frame: SceneFrame) {
      if (last !== mods) {
        sync(mods)
        last = mods
      }
      for (const [id, instance] of roots)
        try {
          instance.layer?.update(frame)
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
