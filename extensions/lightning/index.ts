import { defineMod, type SceneFrame } from '../../src/mods/sdk'

// One clock across both panes. Keep only coordinates and IDs, never pooled nodes.
const panes = new Set<symbol>()
let next = 0
let turn: symbol | undefined
const checked = new Set<symbol>()
function choose(frame: SceneFrame) {
  const candidates = frame.targets().filter((t) => {
    if (t.kind !== 'transaction' || !t.key.startsWith('tx:') || t.width < 8) return false
    const node = t.nodes?.[0]
    if (node && (!node.renderable || node.alpha < 0.25)) return false
    const y = t.y - frame.offset
    const x = frame.origin + t.x * (frame.mirrored ? -frame.scale : frame.scale)
    return y > 42 && y < frame.height - 18 && x > 0 && x < frame.canvas.clientWidth
  })
  return candidates[Math.floor(Math.random() * candidates.length)]
}

function bolt(x: number, y: number, top: number) {
  const points = [x + Math.random() * 90 - 45, top]
  const count = Math.max(5, Math.ceil((y - top) / 24))
  for (let i = 1; i < count; i++) {
    points.push(x + (Math.random() - 0.5) * 48, top + ((y - top) * i) / count)
  }
  return [...points, x, y]
}

export default defineMod({
  manifest: {
    api: 1,
    id: 'lightning',
    name: 'Lightning Strike',
    version: '1.0.0',
    author: 'TxStreet',
    description:
      'Every five seconds a bolt strikes one random visible transaction across the streets. Its sprite vanishes briefly. The transaction stays in the explorer.',
  },
  hooks: {
    layer(_root, _chain, _prefs, graphics) {
      const pane = Symbol()
      panes.add(pane)
      const ink = graphics()
      let hit: { id: string; time: number; x: number; y: number; path: number[] } | undefined
      return {
        update(frame) {
          const now = frame.time
          if (!next) next = now + 5
          if (now >= next) {
            if (now - next > 0.15) checked.clear()
            if (checked.has(pane)) return
            const active = [...panes]
            turn ??= active[Math.floor(Math.random() * active.length)]
            if (turn === pane || now - next > 0.15) {
              const target = choose(frame)
              if (target) {
                const { x, y } = target
                hit = {
                  id: target.key.slice(3),
                  time: now,
                  x,
                  y,
                  path: bolt(x, y, frame.offset - 16),
                }
                checked.clear()
                next = now + 5
                turn = undefined
              } else {
                checked.add(pane)
                turn = active.find((p) => !checked.has(p))
                // No bursts or continuous target scans on an empty street.
                if (!turn || now - next > 0.15) {
                  turn = undefined
                  checked.clear()
                  next = now + 0.5
                }
              }
            }
          }
          if (!hit) return
          const { x, y, path, id } = hit
          const age = now - hit.time
          if (age >= 4) {
            ink.clear()
            hit = undefined
            return
          }
          frame.hideTransaction?.(id)
          ink.clear()
          if (age > 0.85) return
          if (!frame.motion) {
            ink.circle(x, y, 14).stroke({ width: 2, color: 0xffd673, alpha: 1 - age / 0.85 })
            return
          }
          if (age < 0.24) {
            const alpha = 1 - age / 0.24
            ink.poly(path, false).stroke({ width: 11, color: 0x6672ff, alpha: 0.36 * alpha })
            ink.poly(path, false).stroke({ width: 5, color: 0x85eaff, alpha })
            ink.poly(path, false).stroke({ width: 2, color: 0xffffff, alpha })
            for (let i = 4; i < path.length - 3; i += 8) {
              const a = path[i],
                b = path[i + 1],
                side = i % 16 === 4 ? 1 : -1
              ink
                .moveTo(a, b)
                .lineTo(a + side * 18, b + 9)
                .lineTo(a + side * 14, b + 16)
                .lineTo(a + side * 28, b + 28)
                .stroke({ width: 1.6, color: 0xdffaff, alpha })
            }
          }
          const t = Math.min(1, age / 0.7)
          ink
            .circle(x, y, 8 + 30 * t)
            .stroke({ color: 0xb5faff, width: 3 * (1 - t) + 0.1, alpha: 1 - t })
          for (let i = 0; i < 14; i++) {
            const a = i * 2.4,
              r = (24 + (i % 5) * 8) * t
            ink
              .circle(
                x + Math.cos(a) * r,
                y + Math.sin(a) * r - 42 * t + 62 * t * t,
                2.4 * (1 - t) + 0.1,
              )
              .fill({ color: i % 2 ? 0xffcc60 : 0xc7faff, alpha: 1 - t })
          }
        },
        dispose() {
          checked.delete(pane)
          panes.delete(pane)
          if (turn === pane) turn = undefined
          if (!panes.size) next = 0
          ink.clear()
        },
      }
    },
  },
})
