import { Container, Sprite, Texture } from 'pixi.js'
import { curbX, marketExitX } from '../streetLayout.mjs'
import { companionCanvas } from './paint'
import type { Companion } from './types'

// Deliberately separate from the rider's hit area. One texture per street,
// up to 36 display objects shared across all walkers. No per-frame rasterization.
export function companions(crowd: Container) {
  const sprites: Sprite[] = []
  let count = 0,
    art: Companion | undefined,
    texture: Texture | undefined
  function clear() {
    for (const sprite of sprites) sprite.destroy()
    sprites.length = 0
    texture?.destroy(true)
    texture = art = undefined
  }
  function begin(current: Companion | undefined) {
    if (current !== art) {
      clear()
      art = current
      if (art) texture = Texture.from(companionCanvas(art))
    }
    count = 0
  }
  function trail(
    x: number,
    y: number,
    scale: number,
    alpha: number,
    seed: number,
    time: number,
    motion: boolean,
  ) {
    if (!art || !texture || x < marketExitX || x >= curbX || alpha <= 0) return
    // Followers emerge one by one. Keep them on the pavement and fade at the curb.
    const stride = Math.min(1.18, Math.max(0.82, scale))
    const floating = art.motion === 'float'
    for (let j = 0; j < art.count && count < 36; j++) {
      const left = x - (21 + 13 * j) * stride
      if (left <= marketExitX) break
      let s = sprites[count++]
      if (!s) {
        s = new Sprite(texture)
        s.eventMode = 'none'
        s.anchor.set(0.5, 0.78)
        crowd.addChild(s)
        sprites.push(s)
      }
      const phase = motion ? Math.sin(time * (floating ? 3 : 10) + (seed % 113) - j * 1.55) : 0
      s.visible = true
      s.alpha = alpha * Math.min(1, (left - marketExitX) / 14, (curbX - x) / 16)
      s.scale.set(((18 - j * 1.65) * stride) / 96)
      s.rotation = phase * (floating ? 0.08 : 0.16)
      s.position.set(
        left,
        y + (floating ? -14 + phase * 3 : 13 - Math.abs(phase) * 1.9 - j * 0.5) * scale,
      )
      s.zIndex = y - 0.1
    }
  }
  function end() {
    for (let i = count; i < sprites.length; i++) sprites[i].visible = false
  }
  return { begin, trail, end, dispose: clear }
}
