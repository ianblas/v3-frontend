import { canvasHover } from './canvasHover.mjs'
import { Application, Container, Sprite, TilingSprite, type FederatedPointerEvent } from 'pixi.js'
import { boulevardBus } from './boulevard'
import { courtyard, streetTile, tileWidth, type Theme } from './boulevardArt'
import { lightOffset, busCenter, laneEdge } from './streetLayout.mjs'
import type { Rollup } from './features'
import type { Block } from './live'
import { stops, type Reading } from './rollup'

// Three independent RPC checkpoints, not consecutive blocks or a forecast.
export async function platforms(
  host: HTMLElement,
  chain: Rollup,
  mirrored: boolean,
  theme: Theme,
  read: () => Reading[],
  motion: () => boolean,
  inspect: (block: Block, id: string) => void,
) {
  const app = new Application()
  await app.init({
    resizeTo: host,
    autoDensity: true,
    antialias: true,
    resolution: Math.min(devicePixelRatio, 2),
    backgroundAlpha: 0,
  })
  const releaseHover = canvasHover(app.canvas, app.renderer.events.features)
  host.appendChild(app.canvas)
  const scene = new Container()
  app.stage.addChild(scene)
  const tile = new TilingSprite({ texture: streetTile(theme), width: tileWidth, height: 1000 })
  tile.tileScale.set(0.5)
  tile.x = laneEdge - tileWidth
  scene.addChild(tile)
  // Reuse the boulevard's cached landscaping at the outer edge of wide platforms.
  const lots = Array.from({ length: 6 }, (_, i) => {
    const prop = new Sprite(courtyard(theme, (i * 5 + (chain === 'base' ? 3 : 0)) % 12))
    prop.anchor.set(0.5)
    prop.alpha = 0.4
    prop.scale.set(lightOffset(mirrored, 0.48), 0.48)
    scene.addChild(prop)
    return prop
  })
  const empty = new Set<string>()
  const slots = stops.map(() => {
    const bus = boulevardBus(scene, chain, mirrored, theme)
    bus.body.eventMode = 'static'
    bus.body.cursor = 'pointer'
    bus.body.on('pointerover', () => bus.dashboard(0, 1, true, false))
    bus.body.on('pointerout', () => bus.dashboard(0, 1, false, false))
    bus.dashboard(0, 1, false, false)
    let block: Block | undefined,
      changed = 0
    bus.body.on('pointertap', (e: FederatedPointerEvent) => {
      if (!block) return
      const p = bus.body.toLocal(e.global)
      inspect(block, bus.interior.pick(p.x, p.y))
    })
    return {
      bus,
      draw(next: Block | null, y: number) {
        bus.body.visible = !!next
        if (!next) return
        if (next !== block) {
          changed = performance.now()
          block = next
          bus.label.text = next.rows.length.toLocaleString() + ' tx'
          bus.interior.update(0, next.rows.length, next.rows, empty, new Map())
        }
        const t = motion() ? Math.min(1, (performance.now() - changed) / 340) : 1
        bus.body.position.set(busCenter, y + 18 * (1 - t) ** 3)
        bus.body.alpha = 0.68 + 0.32 * t
      },
    }
  })
  const observer = new ResizeObserver(() => app.resize())
  observer.observe(host)
  app.ticker.add(() => {
    const h = app.screen.height,
      w = app.screen.width
    const scale = Math.min(h / (3 * 324), w / 500)
    if (!scale) return
    scene.scale.set(mirrored ? -scale : scale, scale)
    scene.x = mirrored ? laneEdge * scale : w - laneEdge * scale
    tile.height = h / scale
    const margin = (w - 159 * scale - 310) / 2
    for (let i = 0; i < lots.length; i++) {
      const prop = lots[i]
      prop.visible = margin > 120 * scale
      if (prop.visible)
        prop.position.set(laneEdge - (w - margin * 0.55) / scale, ((i + 0.5) * h) / (6 * scale))
    }
    const data = read()
    slots.forEach((slot, i) => slot.draw(data[i].block, ((i + 0.5) * h) / (3 * scale) - 143))
  })
  return () => {
    releaseHover()
    observer.disconnect()
    for (const { bus } of slots) bus.interior.destroy()
    app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true })
  }
}
