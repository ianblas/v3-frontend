import type { Network } from './mods/types'
import type { Skin } from './mods/sdk'
import { confirmedMap } from './cabinTiles'
import { confirmedTrim } from './fleet.mjs'
import { busCenter, curbX, laneEdge } from './streetLayout.mjs'
import { Container, Graphics, Text } from 'pixi.js'
import { boulevardBus } from './boulevard'
import { crossingPulse, finishY, parkingPose } from './depotLayout.mjs'
import type { Theme } from './boulevardArt'
import type { Chain } from './features'
import { rate, unit, type Block } from './live'
import { blockRate } from './blockHover.mjs'

type Inspect = (block: Block, id: string) => void
function label(
  parent: Container,
  x: number,
  y: number,
  size: number,
  fill: number,
  mirrored: boolean,
  value = '',
) {
  const t = new Text({
    text: value,
    style: { fontFamily: 'system-ui, sans-serif', fontSize: size, fontWeight: 'bold', fill },
    resolution: 2,
  })
  t.anchor.set(0.5)
  t.position.set(x, y)
  if (mirrored) t.scale.x = -1
  parent.addChild(t)
  return t
}

// The normal street texture already continues above the live stop.
// Draw the crossing on top of it and beneath the passing vehicles.
function crossing(layer: Container, theme: Theme, mirrored: boolean) {
  const mint = theme === 'Matrix' ? 0x77ffa8 : 0x65f5cf
  const stripe = new Graphics()
  const flash = new Graphics()
  layer.addChild(stripe, flash)
  const left = curbX + 20
  const right = laneEdge - 10
  stripe.rect(left, finishY - 6, right - left, 12).fill(0x1e3138)
  for (let i = 0; i < 26; i++) {
    stripe.rect(left + i * 5, finishY - 5 + (i % 2) * 5, 5, 5).fill({ color: mint, alpha: 0.68 })
  }
  const badgeX = curbX - 83
  stripe.roundRect(badgeX - 67, finishY - 14, 134, 28, 5).fill(0x193c3d)
  const caption = label(layer, badgeX, finishY, 14, mint, mirrored, '✓ CONFIRMED')
  flash.rect(left, finishY - 6, right - left, 12).fill(mint)
  flash.roundRect(badgeX - 67, finishY - 14, 134, 28, 5).stroke({ color: mint, width: 2 })
  const pulse = new Graphics()
  layer.addChild(pulse)
  for (const side of [-1, 1]) {
    const x = busCenter + side * 66
    pulse.roundRect(x - 4, -13, 8, 26, 3).fill(mint)
    pulse.roundRect(x - 2, -12, 4, 13, 2).fill(0xffffff)
  }
  return (progress: number) => {
    const phase = crossingPulse(progress)
    const strength = phase > 0 ? 1 - phase : 0
    flash.alpha = strength
    pulse.alpha = strength
    pulse.y = finishY - 110 * phase
    caption.tint = strength > 0.3 ? 0xffffff : mint
  }
}

const empty = new Set<string>()
const rows = new Map()
function vehicle(
  parent: Container,
  theme: Theme,
  chain: Chain,
  mirrored: boolean,
  skin?: Skin,
  network?: Network,
) {
  const bus = boulevardBus(parent, chain, mirrored, theme, skin, network)
  bus.body.pivot.set(0, 142)
  bus.brakes.visible = false
  const info = new Container()
  parent.addChild(info)
  const night = theme === 'Matrix'
  const mint = night ? 0x88ff95 : 0x93e5cf
  const panel = new Graphics()
  info.addChild(panel)
  panel.roundRect(-155, -43, 310, 96, 10).fill({ color: 0x19242a, alpha: 0.22 })
  panel.roundRect(-155, -48, 310, 96, 10).fill(night ? 0x03291c : 0x203347)
  panel.roundRect(-142, -33, 43, 28, 5).fill(night ? 0x135b35 : 0x384f63)
  const height = label(info, -1, -19, 21, mint, false)
  const number = label(info, -121, -19, 15, night ? 0x7affb4 : 0xffdc8d, false)
  const date = label(info, 100, -19, 13, 0xf3f7ff, false)
  const summary = label(info, -66, 18, 15, 0xd5e2f2, false)
  const fee = label(info, 78, 18, 13, 0xfad489, false)
  info.scale.x = mirrored ? -1 : 1
  let current: Block | undefined, inspect: Inspect
  let down: { block: Block; id: string; x: number; y: number } | undefined
  let hovered = false,
    labelHovered = false
  let typical = '',
    highest = ''
  let highlights: Map<string, string> | undefined
  for (const node of [bus.body, info]) {
    node.eventMode = 'static'
    node.cursor = 'pointer'
    node.on('pointerover', () => {
      hovered = true
      labelHovered = node === info
    })
    node.on('pointerout', () => (labelHovered = hovered = false))
    node.on('pointerdown', (e) => {
      if (!current) return
      const { x, y } = e.getLocalPosition(bus.body)
      down = {
        block: current,
        id: node === info ? '' : bus.interior.pick(x, y) || '',
        x: e.global.x,
        y: e.global.y,
      }
    })
    node.on('pointertap', (e) => {
      if (down && Math.hypot(e.global.x - down.x, e.global.y - down.y) < 9)
        inspect(down.block, down.id)
      down = undefined
    })
  }
  return {
    target() {
      if (current && bus.body.visible) {
        const height = 286 - confirmedTrim(current)
        return {
          key: 'block:' + current.height,
          kind: 'block' as const,
          x: bus.body.x,
          y: bus.body.y - 142 + height / 2,
          width: 104,
          height,
          color: network?.color ?? (chain === 'btc' ? '#f2a445' : '#6e9adc'),
          nodes: [bus.body, info],
          occupants: current.rows,
          seat: (id: string) => bus.interior.tile(id) ?? bus.interior.position(id),
        }
      }
    },
    show(
      b: Block,
      index: number,
      progress: number,
      open: Inspect,
      maps: boolean,
      group?: ReadonlySet<string>,
    ) {
      bus.body.visible = info.visible = true
      inspect = open
      const pose = parkingPose(index, progress)
      const trim = confirmedTrim(b)
      bus.body.position.set(pose.x, pose.y)
      info.position.set(97, pose.y - trim / 2)
      info.alpha = index === 0 ? Math.min(1, Math.max(0, (progress - 0.68) * 4)) : 1
      info.eventMode = info.alpha > 0.8 ? 'static' : 'none'
      if (current !== b) {
        current = b
        bus.resize(trim)
        height.text = '#' + b.height.toLocaleString()
        date.text = new Date(b.timestamp * 1000).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
        summary.text =
          b.rows.length.toLocaleString() +
          ' tx · ' +
          ((b.used / b.limit) * 100).toFixed(1) +
          '% full'
        summary.scale.x = Math.min(1, 148 / summary.getLocalBounds().width)
        const txs = network || chain === 'eth' ? b.rows : b.rows.slice(1)
        const rates = txs.map((t) => t.fee).filter(Number.isFinite)
        const mid = blockRate(chain, b, undefined)
        typical =
          mid == null
            ? 'Median fee unavailable'
            : 'Median ' +
              rate(mid) +
              ' ' +
              (network ? (network.feeUnit ?? 'fee/unit') : unit(chain))
        const peak = rates.reduce((a, b) => Math.max(a, b), 0)
        highest =
          'Peak ' + rate(peak) + ' ' + (network ? (network.feeUnit ?? 'fee/unit') : unit(chain))
        highlights = new Map(
          txs
            .filter((t) => t.fee === peak && peak > 0 && peak !== mid)
            .slice(0, 5)
            .map((t) => [t.id, '#ffcf66']),
        )
        bus.label.text = '#' + b.height
        bus.label.scale.x = (mirrored ? -1 : 1) * Math.min(1, 72 / bus.label.getLocalBounds().width)
        bus.interior.inside.visible = true
      }
      const caption = labelHovered && highlights?.size ? highest : typical
      if (fee.text !== caption) {
        fee.text = caption
        fee.scale.x = Math.min(1, 127 / fee.getLocalBounds().width)
      }
      number.text = '✓ ' + (index + 1)
      const source = maps ? confirmedMap(b.rows, chain === 'eth', mirrored) : undefined
      bus.interior.update(
        0,
        b.rows.length,
        b.rows,
        empty,
        source?.rows ?? rows,
        labelHovered ? highlights : undefined,
        group,
        0,
        false,
        source,
      )
      bus.dashboard(b.used / b.limit, 1, hovered, false)
    },
    at(y: number) {
      if (!current || !bus.body.visible) return
      const top = bus.body.y - 142
      if (y >= top - 7 && y <= top + 290 - confirmedTrim(current))
        return { block: current, top, interior: bus.interior }
    },
    hide() {
      bus.body.visible = info.visible = false
      labelHovered = hovered = false
    },
    destroy() {
      bus.interior.destroy()
      bus.body.destroy({ children: true })
      info.destroy({ children: true })
    },
  }
}

export function depot(scene: Container, chain: Chain, mirrored: boolean, network?: Network) {
  const layer = new Container()
  scene.addChild(layer)
  let yard: Container | undefined
  let pulse: ReturnType<typeof crossing> | undefined
  let key = ''
  const pool: ReturnType<typeof vehicle>[] = []
  function clear() {
    for (const b of pool) b.destroy()
    pool.length = 0
    yard?.destroy({ children: true })
  }
  return {
    targets: () => (layer.visible ? pool.flatMap((bus) => bus.target() ?? []) : []),
    at(y: number) {
      if (layer.visible)
        for (const bus of pool) {
          const hit = bus.at(y)
          if (hit) return hit
        }
    },
    draw(
      archive: Block[],
      offset: number,
      h: number,
      theme: Theme,
      inspect: Inspect,
      progress: number,
      maps: boolean,
      groupFor?: (rows: Block['rows']) => ReadonlySet<string>,
      skin?: Skin,
    ) {
      layer.visible = offset < 54 && !!archive.length
      if (!layer.visible) return false
      if (key !== (skin?.id ?? theme)) {
        clear()
        yard = new Container()
        layer.addChild(yard)
        pulse = crossing(yard, theme, mirrored)
        key = skin?.id ?? theme
      }
      pulse?.(progress)
      let shown = 0
      for (const [i, b] of archive.entries()) {
        if (i === 0 && progress < 0) continue
        const t = Math.max(0, progress)
        const pose = parkingPose(i, t)
        if (pose.y + 155 * pose.scale < offset || pose.y - 155 * pose.scale > offset + h) continue
        const v =
          pool[shown] ?? (pool[shown] = vehicle(layer, theme, chain, mirrored, skin, network))
        v.show(b, i, t, inspect, maps, groupFor?.(b.rows))
        shown++
      }
      for (let i = shown; i < pool.length; i++) pool[i].hide()
      return true
    },
    clear,
  }
}
