import { Container, Graphics } from 'pixi.js'

// One continuous silhouette per sheet. Translucent circles would darken
// wherever they overlap. Matching endpoints keep recycled strips seamless.
export function cloudBank(group: Container, left: number, variant: number, matrix: boolean) {
  const bank = group.addChild(new Container())
  const paper = matrix
    ? [0x092a20, 0x187659, 0x288a64, 0x39966d, 0x56bf92]
    : [0x344551, 0xc1ced6, 0xd5dee2, 0xe5eaeb, 0xf7f8f6]
  const rand = (i: number) => (Math.sin(variant * 17 + i * 53) + 1) / 2
  for (let layer = 0; layer < 4; layer++) {
    const g = bank.addChild(new Graphics())
    const x = [92, 86, 48, 6][layer]
    const count = 2 + ((variant + Math.max(0, layer - 1)) % 3)
    const height = 210 / count
    g.moveTo(left - 40, 0).lineTo(x, 0)
    for (let i = 0; i < count; i++) {
      const y = i * height
      const reach = 26 + rand(i + Math.max(0, layer - 1) * 7) * 34
      g.bezierCurveTo(x + reach, y, x + reach, y + height, x, y + height)
    }
    g.lineTo(left - 40, 210)
      .closePath()
      .fill({ color: paper[layer], alpha: [0.14, 0.35, 0.55, 1][layer] })
  }
  for (let i = 0; i < 3; i++) {
    const g = bank.addChild(new Graphics())
    const peak = 35 + rand(i + 5) * 24
    for (const [y, color] of [
      [5, paper[2]],
      [0, paper[4]],
    ]) {
      g.moveTo(-47, y + 18)
        .bezierCurveTo(-90, y + 19, -77, y - 35, -45, y - 21)
        .bezierCurveTo(-35, y - peak, 12, y - peak - 10, 24, y - 18)
        .bezierCurveTo(63, y - 31, 75, y + 23, 40, y + 19)
        .quadraticCurveTo(14, y + 37, -12, y + 20)
        .quadraticCurveTo(-32, y + 28, -47, y + 18)
        .closePath()
        .fill(color)
    }
    g.scale.set(i === 1 ? 0.48 : 0.77 + rand(i + 9) * 0.3)
  }
}
export function driftClouds(bank: Container, left: number, variant: number, time: number) {
  for (let j = 0; j < 3; j++) {
    const puff = bank.children[4 + j]
    const phase = variant * 3.71 + j * 2.24
    puff.x =
      left + (3 - left) * (0.45 + 0.34 * Math.sin(phase)) + Math.sin(time * 0.33 + phase) * 13
    puff.y = 35 + j * 70 + Math.cos(time * 0.41 + phase) * 5
  }
}
