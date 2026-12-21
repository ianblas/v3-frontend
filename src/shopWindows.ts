import { Container, Graphics } from 'pixi.js'
import { frontY, signOffset } from './storefront'
import { marqueeLight } from './boulevardData.mjs'

// Paint once in facade coordinates. Pane lights and bulbs only change opacity
// and transforms. One light represents each half of the two shop windows.
export function shopWindows(
  parent: Container,
  windows: number[][],
  trim: number,
  unit: number,
  mirrored: boolean,
  matrix: boolean,
  nft: boolean,
  id: string,
) {
  const sash = new Container()
  sash.x = -56 * unit
  sash.scale.x = unit
  parent.addChild(sash)
  const panes: Graphics[] = []
  const cores: Graphics[] = []
  const spills: Graphics[] = []
  const light = matrix ? 0x81ffc1 : 0xffcc69
  const white = matrix ? 0xd1ffea : 0xfff8c2
  const glass = new Graphics()
  for (const [left, top, width, height] of windows) {
    const y = frontY(top),
      bottom = frontY(top + height),
      h = bottom - y
    const shadow = new Graphics()
    shadow.rect(left, y, width, h).fill({ color: matrix ? 0x052c26 : 0x25435a, alpha: 0.29 })
    sash.addChild(shadow)
    for (const side of [0, 1]) {
      const lamp = new Graphics()
      const x = left + (side * width) / 2
      lamp
        .rect(x, y, width / 2, h)
        .fill({ color: matrix ? 0x79ffb8 : 0xffd476, alpha: nft && left < 40 ? 0.57 : 0.96 })
      lamp.rect(x, y, width / 2, 2).fill({ color: matrix ? 0x268365 : 0xbd663b, alpha: 0.2 })
      sash.addChild(lamp)
      const core = new Graphics()
      const w = width / 2
      core.rect(x, y, w, h).fill({ color: light, alpha: 0.8 })
      core.rect(x, y + 2, w, h - 2).fill({ color: white, alpha: 0.86 })
      core.rect(x, bottom - 2, w, 3.2).fill(white)
      core.rect(x - 0.8, bottom + 1, w + 1.6, 1.8).fill({ color: light, alpha: 0.48 })
      sash.addChild(core)
      cores.push(core)
      panes.push(lamp)
      lamp.alpha = 0
    }
    glass
      .rect(left + width / 2 - 0.45, y, 0.9, h)
      .fill({ color: matrix ? 0x023626 : 0x29414e, alpha: 0.48 })
    glass
      .poly([left + 1, y + 5, left + 5, y + 1, left + 8, y + 1, left + 1, y + 8])
      .fill({ color: 0xffffff, alpha: 0.18 })
    const spill = new Graphics()
    spill
      .poly([left, 89, left + width, 89, left + width + 5, 96, left - 4, 96])
      .fill({ color: light, alpha: 0.27 })
    spill
      .poly([left, 89, left + width, 89, left + width + 2, 92, left - 2, 92])
      .fill({ color: white, alpha: 0.32 })
    spills.push(spill)
    sash.addChild(spill)
  }
  if (mirrored) {
    panes.reverse()
    cores.reverse()
  }
  sash.addChild(glass)
  // A folded canvas shade over the entrance, clear of the glass and sign.
  // The hem extends as the panes light up. The building stays fixed.
  const shade = new Graphics()
  shade.position.set(55, 62)
  shade.poly([-14, 0, 14, 0, 17, 7, -17, 7]).fill(trim)
  shade.rect(-17, 7, 34, 2).fill({ color: trim, alpha: 0.85 })
  for (const side of [-1, 1]) {
    shade
      .poly([side * 3, 0, side * 8, 0, side * 10, 7, side * 4, 7])
      .fill(matrix ? 0x83ffbf : 0xffedc8)
  }
  shade.rect(-17, 7, 34, 1).fill({ color: 0x181721, alpha: 0.22 })
  sash.addChild(shade)
  let marquee: ReturnType<typeof mountMarquee> | undefined
  function mountMarquee() {
    const rail = new Container()
    // The underside of the existing sign is the lamp housing. Only the
    // paper scallops project below it, with a single folded edge for depth.
    rail.position.set(51.5, frontY(38.5 + signOffset(id)))
    if (mirrored) rail.scale.x = -1
    const base = new Graphics()
    base.rect(-49.5, -1, 99, 2.2).fill(trim)
    rail.addChild(base)
    const bulbs = Array.from({ length: 7 }, (_, k) => {
      const b = new Graphics()
      b.x = (k - 3) * 13.6
      b.poly([-3.6, 0, 3.6, 0, 2.5, 3.3, -2.5, 3.3]).fill(light)
      b.poly([-3.3, 0, 3.3, 0, 2.3, 2.2, -2.3, 2.2]).fill(white)
      rail.addChild(b)
      return b
    })
    sash.addChild(rail)
    return { rail, bulbs }
  }
  let extension = 0
  let level = -1,
    desired = -1,
    nextStep = 0,
    lastFrame = -1
  return (target: number | null, leadAge: number | undefined, time: number, motion: boolean) => {
    sash.visible = target != null
    if (target == null) {
      level = desired = -1
      return
    }
    if (desired !== target) {
      desired = target
      // Don't flicker on brief dips at a threshold.
      nextStep = time + (level > target ? 0.55 : 0)
    }
    const immediate = !motion || level < 0 || lastFrame < time - 0.4
    const step = immediate ? 1 : Math.max(0, time - lastFrame) * 8
    lastFrame = time
    if (immediate) level = target
    else if (level !== target && time >= nextStep) {
      level += Math.sign(target - level)
      nextStep = time + 0.09
    }
    const goalExtent = level < 2 ? 0 : level === 2 ? 0.4 : level === 3 ? 0.75 : 1
    const travel = step * 0.35
    extension = immediate
      ? goalExtent
      : extension + Math.max(-travel, Math.min(travel, goalExtent - extension))
    shade.visible = extension > 0
    if (shade.visible) shade.scale.set(0.78 + extension * 0.22, extension * 0.72)
    glass.alpha = 0.5 + extension * 0.5
    const brightness = [0, 0.46, 0.62, 0.95, 1][level]
    for (let k = 0; k < panes.length; k++) {
      const lamp = panes[k],
        goal = k < level ? brightness : 0
      if (lamp.alpha !== goal) lamp.alpha += Math.max(-step, Math.min(step, goal - lamp.alpha))
      cores[k].alpha = level >= 3 ? lamp.alpha * (level === 4 ? 1 : 0.84) : 0
    }
    for (const s of spills) s.alpha = level === 4 ? panes[3].alpha : 0
    const lit = leadAge != null && level === 4 && panes[3].alpha > 0.8
    if (lit && !marquee) marquee = mountMarquee()
    if (marquee) {
      marquee.rail.visible = lit
      if (lit)
        marquee.bulbs.forEach((b, i, bulbs) => {
          const pulse = marqueeLight(leadAge, (10 * i) / (bulbs.length - 1))
          b.scale.set(1 + pulse * 0.28, 1 + pulse * 0.62)
          b.alpha = 0.91 + pulse * 0.09
        })
    }
  }
}
