import { focusColor } from './highlights.mjs'
import { Container, Graphics, Sprite } from 'pixi.js'
import type { walkingSheet } from './boulevardPeople'
import type { Chain } from './features'

export type MarkerPosition = { x: number; y: number; radius: number }

// One short-lived request shared by both renderers. Only the matching
// street reports a position, so a missing transaction never dims either pane.
export type Spotlight = {
  chain: Chain
  id: string
  marker: MarkerPosition
  report: (label: string) => void
}
export type StartSpotlight = (chain: Chain, id: string, report: Spotlight['report']) => () => void

// Keep the marker above the crowd, with a minimum radius in screen pixels.
// A dense cabin is a single texture, so only magnify its one selected seat.
export function streetMarker(
  parent: Container,
  sheet: ReturnType<typeof walkingSheet>,
  slot: number,
) {
  const marker = new Container()
  marker.eventMode = 'none'
  parent.addChild(marker)
  const backing = new Graphics().circle(0, 0, 22).fill(0x102c39)
  const face = new Sprite()
  face.anchor.set(0.5)
  const contrast = new Graphics().circle(0, 0, 22).stroke({ color: 0x0c2835, width: 6 })
  const edge = new Graphics().poly([-9, -40, 9, -40, 0, -29]).stroke({ color: 0x0c2835, width: 2 })
  const rim = new Graphics().circle(0, 0, 22).stroke({ color: 0xffffff, width: 3 })
  const arrow = new Graphics().poly([-9, -40, 9, -40, 0, -29]).fill(0xffffff)
  marker.addChild(backing, face, contrast, rim, edge, arrow)
  return {
    hide() {
      marker.visible = false
    },
    show(
      x: number,
      y: number,
      radius: number,
      pulse: number,
      matrix: boolean,
      seatId?: string,
      followed = false,
    ) {
      marker.visible = true
      marker.position.set(x, y)
      marker.scale.set(radius / 22)
      edge.y = arrow.y = pulse * 2
      arrow.tint = rim.tint = focusColor(followed)
      face.visible = backing.visible = !!seatId
      if (seatId) {
        face.texture = sheet.get(slot, seatId, 0, matrix, true).texture
        face.width = face.height = 36
      }
    },
  }
}
