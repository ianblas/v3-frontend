import { pavement } from './streetPaint.mjs'
import { Circle, Container, Graphics } from 'pixi.js'

// The two canvas edges meet at the centre of one road stud. Draw in
// screen coordinates so the marker stays put when either street scrolls.
export function laneLink(
  stage: Container,
  right: boolean,
  toggle: () => void,
  hover: (on: boolean) => void,
) {
  const stud = new Graphics()
  stage.addChild(stud)
  stud.eventMode = 'static'
  stud.cursor = 'pointer'
  stud.hitArea = new Circle(0, 0, 22)
  let pressed: { x: number; y: number } | undefined
  stud.on('pointerdown', (e) => {
    pressed = { x: e.global.x, y: e.global.y }
  })
  stud.on('pointertap', (e) => {
    if (pressed && Math.hypot(e.global.x - pressed.x, e.global.y - pressed.y) < 9) toggle()
    pressed = undefined
  })
  stud.on('pointerover', () => hover(true))
  stud.on('pointerout', () => hover(false))
  let previous = ''
  return {
    draw(
      width: number,
      height: number,
      single: boolean,
      linked: boolean,
      hot: boolean,
      matrix: boolean,
      road: boolean,
    ) {
      stud.visible = !single
      if (single) return
      // Keep the hit area for keyboards and touch even with the paint hidden.
      stud.alpha = road || hot ? (hot || linked ? 1 : 0.88) : 0
      stud.position.set(right ? 0 : width, Math.round(height / 2))
      const state = String(+linked) + Number(hot) + Number(matrix)
      if (state === previous) return
      previous = state
      const ink = hot
        ? 0xe0f8ef
        : matrix
          ? linked
            ? 0x80eeb4
            : 0x458368
          : linked
            ? 0x93d6c5
            : pavement.reflector
      // A break in the double stripe, with a small stencil painted on the asphalt.
      stud.clear()
      stud.rect(-12, -13, 24, 26).fill(matrix ? 0x071c18 : pavement.asphalt)
      const stroke = { width: 1.8, color: ink, cap: 'round' as const }
      for (const side of [-1, 1]) {
        const end = side * (linked ? 1.6 : 3.5)
        stud
          .moveTo(end, -3.4)
          .lineTo(side * 6.4, -3.4)
          .bezierCurveTo(side * 11, -3.4, side * 11, 3.4, side * 6.4, 3.4)
          .lineTo(end, 3.4)
          .stroke(stroke)
      }
      if (linked) stud.moveTo(-5, 0).lineTo(5, 0).stroke(stroke)
      else stud.moveTo(1.6, -5.2).lineTo(-1.6, 5.2).stroke(stroke)
    },
    destroy() {
      hover(false)
      stud.destroy()
    },
  }
}
