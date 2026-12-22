import { extension, occupiedExtra } from './fleet.mjs'
import type { Network } from './mods/types'
import type { Skin } from './mods/sdk'
import { shopWindows } from './shopWindows'
import { hoverColor } from './highlights.mjs'
import { busPaint, pavement, streetPaint } from './streetPaint.mjs'
import { cloudBank, driftClouds } from './clouds'
import { lightOffset, laneEdge, marketExitX, rearDoorY, doorHalfSpan } from './streetLayout.mjs'
import { Container, FillGradient, Graphics, Sprite, Text, TilingSprite, Texture } from 'pixi.js'
import { courtyard, streetTile, tileLeft, tileWidth, type Theme } from './boulevardArt'
import { marketLayout, marketIndex, facadeScale, confirmedHouseFilter } from './market.mjs'
import { facade, type Shop } from './storefront'
import { storefronts, shopReading, shopLevel, busiestShop } from './boulevardData.mjs'
import { cabin } from './cabin'
import { smooth } from './fleet.mjs'
import { doorOpening } from './crowd.mjs'
import type { Chain, Rider, Street } from './features'
import type { Traffic } from './traffic'
import type { Block } from './live'

function picture(
  parent: Container,
  tex: Texture,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const s = new Sprite(tex)
  s.anchor.set(0.5)
  s.position.set(x, y)
  s.width = width
  s.height = height
  parent.addChild(s)
  return s
}
function lettering(
  parent: Container,
  x: number,
  y: number,
  size: number,
  reverse: boolean,
  fill = 0xffffff,
) {
  const t = new Text({
    text: '',
    style: { fontFamily: 'system-ui, sans-serif', fontWeight: 'bold', fontSize: size, fill },
    resolution: 2,
  })
  t.anchor.set(0.5)
  t.position.set(x, y)
  if (reverse) t.scale.x = -1
  parent.addChild(t)
  return t
}
// Small flush stones meet beneath each doorway. Keep the tile joints
// visible through them and let the last few fade into the open sidewalk.
function marketPaths(layout: ReturnType<typeof marketLayout>, count: number, theme: Theme) {
  const paths = new Graphics()
  paths.eventMode = 'none'
  const stone = theme === 'Matrix' ? 0x60edaa : 0xd1d3d6
  const edge = theme === 'Matrix' ? 0x3ec98c : 0x494a4e
  const opacity = theme === 'Matrix' ? 0.12 : 0.19
  function slab(x: number, y: number, width: number, height: number, strength = 1) {
    paths
      .roundRect(x, y + 1, width, height, 2)
      .fill({ color: edge, alpha: (theme === 'Matrix' ? 0.17 : 0.07) * strength })
    paths.roundRect(x, y, width, height, 2).fill({ color: stone, alpha: opacity * strength })
  }
  for (let i = 0; i < count; i++) {
    const door = layout.door(i)
    if (theme === 'Holiday') {
      // Snow collects at the corners of each facade, clear of the doorway.
      const side = i % 3 === 1 ? 1 : -1
      const x = door.x + ((side * layout.width) / layout.columns) * 0.34
      const radius = 12 + ((i * 7) % 9)
      for (const dy of [2, 0]) {
        paths
          .ellipse(x, door.y + dy, radius, 5)
          .ellipse(x + side * 8, door.y + dy - 4, radius * 0.7, 6)
          .ellipse(x - side * radius, door.y + dy + 3, 4, 2)
          .fill(dy ? 0xb5c9d9 : 0xedf6fb)
      }
    }
    const y = door.aisleY
    const next = i + 1 < count && (i + 1) % layout.columns !== 0
    const end = next ? layout.door(i + 1).x - 9 : marketExitX
    // The doorway moves with the shop while the shared aisle stays level.
    slab(door.x - 8, door.y - 1, 16, y - door.y - 5)
    slab(door.x - 8, y - 5, 16, 10)
    const start = door.x + 9
    const pieces = Math.max(1, Math.round((end - start) / 18))
    const step = (end - start) / pieces
    for (let j = 0; j < pieces; j++) {
      const strength = next ? 1 : Math.min(1, (pieces - j) / 3)
      slab(start + j * step, y - 5, step - 1, 10, strength)
    }
  }
  return paths
}

export function district(
  parent: Container,
  depth: Container,
  theme: Theme,
  chain: Chain,
  mirrored: boolean,
  left: number,
  right: number,
  h: number,
  pick: (id: string) => void,
  shops: Shop[],
  marquee: (id: string | undefined, time: number, motion: boolean) => number,
  skin?: Skin,
) {
  const matrix = theme === 'Matrix'
  const land = new Graphics()
  parent.addChild(land)
  // Extend the same tiled boulevard upward for the twelve historical stops.
  const above = 420 * 11
  land
    .rect(left - 2, -above, right - left + 4, h + above)
    .fill(matrix ? 0x08251b : pavement.concrete)
  const tile = new TilingSprite({
    texture: streetTile(theme, skin),
    width: tileWidth,
    height: h + above,
  })
  tile.y = -above
  tile.tileScale.set(0.5)
  tile.x = tileLeft
  parent.addChild(tile)
  if (right > laneEdge) {
    land.rect(laneEdge, -above, 8, h + above).fill(matrix ? 0x03140c : pavement.asphalt)
    if (matrix) land.rect(laneEdge + 1, -above, 3, h + above).fill(0x32ee90)
    land.rect(laneEdge + 8, -above, 10, h + above).fill(matrix ? 0x2c7755 : pavement.curb)
  }
  const privacy = String(chain) === 'xmr'
  const layout = marketLayout(left, chain)
  const slot = marketIndex(chain, shops)
  const bottom = layout.height(shops.length)
  const pitch = layout.width / layout.columns
  const sceneryOpacity = theme === 'Default' ? 0.3 : 0.46
  const offsetLot = chain === 'eth' ? 0 : chain === 'btc' ? 5 : 9
  const lot = (i: number) => courtyard(theme, (((i + offsetLot) % 12) + 12) % 12)
  function landscape(
    container: Container,
    texture: Texture,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    const prop = picture(container, texture, x, y, w, h)
    prop.scale.x = lightOffset(mirrored, prop.scale.x)
    return prop
  }
  for (let i = shops.length; i % layout.columns; i++) {
    const d = layout.door(i)
    landscape(parent, lot(i), d.x, layout.rowY(i) - 40, pitch - 2, 100).alpha = sceneryOpacity
  }
  parent.addChild(marketPaths(layout, shops.length, theme))
  const openings = new Float32Array(shops.length)
  const doors: ((open: number) => void)[] = []
  function exit(rider: Rider, age: number) {
    const i = slot(rider)
    if (i >= 0) openings[i] = Math.max(openings[i], doorOpening(age))
  }
  function animateDoors() {
    for (let i = 0; i < doors.length; i++) doors[i](openings[i])
    openings.fill(0)
  }
  const fronts: Container[] = []
  const panels = shops.map((v, i) => {
    const group = new Container()
    const { x, y } = layout.door(i)
    group.position.set(x, y - 90 * facadeScale)
    group.scale.y = facadeScale
    const normalDepth = layout.depth(i)
    const hoverDepth = layout.depth(i, true)
    group.zIndex = normalDepth
    depth.addChild(group)
    fronts.push(group)
    const shop = facade(v, theme, mirrored, layout.roofShift, skin)
    const unit = pitch / 112
    group.hitArea = { contains: (x: number, y: number) => shop.contains(x / unit + 56, y) }
    group.eventMode = 'static'
    group.cursor = 'pointer'
    group.on('destroyed', shop.release)
    picture(group, shop.texture, 0, 50, pitch, 100)
    let halo: Sprite | undefined
    group.on('destroyed', () => halo?.destroy())

    // Two folding glass panels pivot into the frame. Only their horizontal
    // projection changes. The doorway and pavement light sit behind them.
    const entry = new Container()
    entry.scale.x = unit
    group.addChild(entry)
    const light = new Graphics()
    light.rect(-10, 69, 20, 20).fill(matrix ? 0x70ffad : 0xffdc87)
    light
      .poly([-10, 89, 10, 89, 17, 99, -17, 99])
      .fill({ color: matrix ? 0x55ffac : 0xffda74, alpha: 0.48 })
    entry.addChild(light)
    const leaves = [-1, 1].map((sign) => {
      const leaf = new Graphics()
      leaf.x = sign * 10
      leaf.rect(0, 69, 10, 20).fill(matrix ? 0x093822 : 0x29303b)
      leaf.rect(1, 70, 8, 11).fill(shop.glass)
      leaf.rect(7, 82, 2, 3).fill(matrix ? 0x73ffbb : 0xffcf66)
      entry.addChild(leaf)
      return { leaf, sign }
    })
    let lastOpen = -1
    doors.push((open) => {
      if (lastOpen === open) return
      lastOpen = open
      light.alpha = open
      for (const { leaf, sign } of leaves) leaf.scale.x = -sign * (1 - open * 0.92)
    })
    const showActivity = shopWindows(
      group,
      shop.windows,
      shop.trim,
      unit,
      mirrored,
      matrix,
      !!v.nft,
    )
    group.on('pointertap', () => pick('house:' + v.id))
    group.on('pointerover', () => {
      hover = i
    })
    group.on('pointerout', () => {
      if (hover === i) hover = -1
    })
    return (
      item: { count: number | null; share: number; unit: string },
      active: boolean,
      offset: number,
      height: number,
      time: number,
      motion: boolean,
      leadAge: number | undefined,
    ) => {
      // Direct hover and a traced transaction share the same raised facade.
      const z = active ? hoverDepth : normalDepth
      if (group.zIndex !== z) group.zIndex = z
      group.visible = group.y + 100 * facadeScale > offset && group.y < offset + height
      if (halo) halo.visible = active && group.visible && group.renderable
      if (!group.visible) return
      showActivity(shopLevel(chain, item), leadAge, time, motion)
      if (active && !halo) {
        // The outline follows the facade without intercepting the pointer.
        halo = picture(
          depth,
          shop.outline(),
          x,
          group.y + 50 * facadeScale,
          121 * unit,
          109 * facadeScale,
        )
        halo.eventMode = 'none'
        halo.visible = group.renderable
      }
      if (halo && active) halo.zIndex = group.zIndex + 0.1
    }
  })
  // Recycle landscaping as the camera moves. A long backlog must not
  // allocate a separate strip of props for every projected bus.
  const strips: Container[] = []
  function strip(variant: number) {
    const group = new Container()
    group.alpha = sceneryOpacity
    if (privacy) {
      group.zIndex = 1_000_000
      group.eventMode = 'none'
      depth.addChild(group)
      group.alpha = 1
      cloudBank(group, left, variant, matrix)
      return group
    }
    parent.addChild(group)
    const park = new Container()
    group.addChild(park)
    for (let col = 0; col < layout.columns; col++) {
      const x = layout.door(col).x
      if (theme !== 'Default' || (variant + col) % 3 !== 0)
        landscape(park, lot(variant * 7 + col), x, 57, pitch, 100)
      if (theme !== 'Default' || (variant + col) % 3 !== 1)
        landscape(park, lot(variant * 7 + col + 5), x, 161, pitch, 100)
    }
    for (let row = 0; row < 2; row++) {
      const y = 57 + row * 104
      let garden = variant * 7 + row * 5 + 2
      for (let x = layout.edge - 56; x > left - 56; x -= 112)
        landscape(group, lot(garden++), x, y, 112, 100)
      for (let x = laneEdge + 74; x < right + 56; x += 112)
        landscape(group, lot(garden++), x, y, 112, 100)
    }
    return group
  }
  let hover = -1,
    old: Traffic | undefined,
    oldHead: Block | null = null,
    counts = storefronts(chain, null, null, shops, slot)

  let leader = -1
  let lastFocus = '',
    origin = -1
  function update(
    live: Traffic | undefined,
    head: Block | null,
    camera: number,
    height: number,
    focus: string,
    time: number,
    motion: boolean,
  ) {
    if (old?.pool !== live?.pool || old?.buses !== live?.buses || oldHead !== head) {
      lastFocus = ''
      origin = -1
      counts = storefronts(chain, live?.inventory, head, shops, slot)
      leader = busiestShop(chain, counts)

      old = live
      oldHead = head
    }
    const n = Math.ceil(height / 210) + 3
    for (let i = n; i < strips.length; i++) strips[i].visible = false
    for (let i = 0; i < n; i++) {
      const row = Math.floor((camera - bottom) / 210) + i - 1
      const at = ((row % n) + n) % n
      const g = strips[at] ?? (strips[at] = strip(at))
      g.visible = true
      g.y = bottom + row * 210
      g.children[0].visible = privacy || g.y + 25 >= bottom
      if (privacy) driftClouds(g.children[0] as Container, left, at, motion ? time : 0)
    }
    if (focus !== lastFocus) {
      lastFocus = focus
      const focused = focus && live ? live.seats.rows.get(focus) : null
      origin = focused ? slot(focused) : -1
    }
    const active = hover >= 0 ? hover : origin
    const leadAge = marquee(shops[leader]?.id, time, motion)
    panels.forEach((draw, i) =>
      draw(
        counts[i],
        active === i,
        camera,
        height,
        time,
        motion,
        i === leader ? leadAge : undefined,
      ),
    )
    return {
      hover,
      origin,
      detail:
        hover < 0
          ? undefined
          : shops[hover].name +
            (hover === leader ? ' · Most active' : '') +
            '\n' +
            shopReading(chain, counts[hover], live?.inventory, head),
    }
  }
  return {
    update,
    fronts,
    scenery() {
      const result: { x: number; y: number; node: Container }[] = []
      for (const group of strips)
        if (group.visible)
          for (const child of group.children) {
            if (!child.visible) continue
            for (const node of child instanceof Sprite ? [child] : child.children)
              result.push({ x: node.x, y: group.y + node.y, node })
          }
      return result
    },
    slot,
    confirmedFilter: confirmedHouseFilter(slot),
    layout,
    exit,
    animateDoors,
    extend(height: number) {
      // Both layers start at -above. Scale only the flat backing shapes.
      land.pivot.y = -above
      land.y = -above
      land.scale.y = (height + above) / (h + above)
      tile.height = height + above
    },
    destroyFronts() {
      if (privacy) for (const g of strips) g.destroy({ children: true })
      for (const g of fronts) g.destroy({ children: true })
    },
  }
}

// Share two small gradient textures across streets and moving routes.
function traceGradient(vertical: boolean) {
  return new FillGradient({
    type: 'linear',
    textureSpace: 'local',
    start: { x: 0, y: 0 },
    end: vertical ? { x: 0, y: 1 } : { x: 1, y: 0 },
    colorStops: [
      { offset: 0, color: hoverColor },
      { offset: 0.35, color: '#21c9aa' },
      { offset: 0.65, color: '#21c9aa' },
      { offset: 1, color: hoverColor },
    ],
  })
}
const across = traceGradient(false)
const along = traceGradient(true)

// One trace for the selected transaction. Endpoints come from the current
// snapshot and on-screen vehicle positions, never from the crowd's order.
export function drawTrace(
  g: Graphics,
  x: number,
  y: number,
  origin: { x: number; y: number; aisleY: number } | undefined,
  doorY: number | undefined,
  matrix: boolean,
  stroke: string,
) {
  const start = origin ?? { x, y }
  const endX = doorY === undefined ? x : 355
  const endY = doorY ?? y
  const vertical = Math.abs(endX - start.x) < Math.abs(endY - start.y)
  function leg(a: number, b: number, c: number, d: number) {
    const mid = (a + c) / 2
    g.bezierCurveTo(mid, b, mid, d, c, d)
  }
  // Draw every bend in one subpath so the gradient never restarts at a join.
  function route() {
    g.moveTo(start.x, start.y)
    if (origin) {
      const exit = Math.min(endX, marketExitX)
      const sy = endX < marketExitX ? y : origin.aisleY
      const r = Math.max(0, Math.min(7, exit - origin.x, sy - origin.y))
      g.lineTo(origin.x, sy - r)
        .quadraticCurveTo(origin.x, sy, origin.x + r, sy)
        .lineTo(exit, sy)
      if (x > marketExitX) leg(exit, sy, x, y)
      else if (doorY !== undefined) {
        leg(exit, sy, 355, doorY)
        return g
      }
    }
    if (doorY !== undefined) leg(x, y, 355, doorY)
    return g
  }
  route().stroke({ color: matrix ? 0x012617 : 0xffffff, width: 6, alpha: 0.94 })
  if (stroke === hoverColor) route().stroke({ fill: vertical ? along : across, width: 3 })
  else route().stroke({ color: stroke, width: 3 })
  function pin(a: number, b: number) {
    g.circle(a, b, 6).fill(stroke).stroke({ color: 0xffffff, width: 2 })
  }
  if (origin) pin(origin.x, origin.y)
  if (doorY !== undefined) pin(355, doorY)
}

// The vehicle footprint, interior crop and sliding entry are all in the
// same top-down coordinate space as the hit test and boarding path.
export function boulevardBus(
  parent: Container,
  chain: Street,
  mirrored: boolean,
  theme: Theme,
  skin?: Skin,
  network?: Network,
  parked = false,
) {
  const matrix = theme === 'Matrix',
    winter = theme === 'Holiday'
  const paint = network
    ? [1, 1.3, 0.68].map((factor) =>
        [1, 3, 5].reduce(
          (n, i) =>
            n * 256 +
            Math.min(255, Math.round(parseInt(network.color.slice(i, i + 2), 16) * factor)),
          0,
        ),
      )
    : busPaint[chain]
  const [base, rail, deep] =
    skin?.colors?.(chain) ?? (matrix ? [0x008552, 0x53ed98, 0x00512f] : paint).map(streetPaint)
  const dark = matrix ? 0x032619 : 0x202934
  const glass = matrix ? 0x095c3b : 0x42576a
  const paper = matrix ? 0x81efa5 : 0xffefc9
  const body = new Container()
  parent.addChild(body)
  const shadow = new Graphics()
  if (!matrix) {
    shadow
      .roundRect(-53 + lightOffset(mirrored, 5), 0, 106, 294, 10)
      .fill({ color: 0x15121e, alpha: 0.38 })
    body.addChild(shadow)
  }
  const glow = new Graphics()
  glow.roundRect(-56, -7, 112, 301, 13).roundRect(-56, -11, 109, 298, 13).fill(hoverColor)
  const mirrorGlow = new Graphics()
  for (const sign of [-1, 1]) mirrorGlow.roundRect(sign * 58 - 8, 9, 16, 22, 7).fill(hoverColor)
  const shell = new Graphics()
  shell.roundRect(-52, -3, 104, 293, 9).fill(deep)
  shell.roundRect(-52, -7, 101, 290, 9).fill(base)
  const front = new Graphics()
  const rear = new Graphics()
  const middle = new Graphics()
  body.addChild(glow, mirrorGlow, shell, front, rear, middle)
  front.roundRect(-43, -6, 84, 3, 1).fill(rail)
  rear.roundRect(-39, 282, 78, 4, 1).fill(dark)
  for (const s of [-1, 1]) {
    front.roundRect(s * 45 - 3, 0, 6, 6, 2).fill(paper)
    front.rect(s * 53 - 4, 19, 8, 3).fill(dark)
    front.roundRect(s * 58 - 4, 13, 8, 14, 3).fill(dark)
    rear.roundRect(s * 39 - 7, 272, 14, 7, 2).fill(matrix ? 0x006738 : 0xa53837)
  }
  // The cabin covers the roof emblem and vents when passengers are visible.
  for (let i = 0; i < 3; i++) rear.roundRect(-19, 207 + i * 5, 38, 2, 1).fill(deep)
  const roofLogos: { logo: Text; y: number }[] = []
  const emblem = (under: Graphics, y: number, size: number) => {
    const fill = matrix ? 0xbaffdc : 0xffffff
    if (network?.symbol === 'xmr') {
      const s = size
      under
        .circle(0, y, s)
        .fill(fill)
        .poly([
          -s * 0.77,
          y + s * 0.33,
          -s * 0.77,
          y - s * 0.46,
          0,
          y + s * 0.16,
          s * 0.77,
          y - s * 0.46,
          s * 0.77,
          y + s * 0.33,
          s * 0.52,
          y + s * 0.33,
          s * 0.52,
          y + 0.06 * s,
          0,
          y + 0.5 * s,
          -s * 0.52,
          y + 0.06 * s,
          -s * 0.52,
          y + s * 0.33,
        ])
        .fill(matrix ? 0x008552 : 0xed6b27)
    } else if (chain === 'eth') {
      under
        .poly([
          0,
          y - size,
          -size * 0.62,
          y + size * 0.04,
          0,
          y - size * 0.22,
          size * 0.62,
          y + size * 0.04,
        ])
        .fill(fill)
      under
        .poly([
          0,
          y - size * 0.14,
          -size * 0.52,
          y + 0.06 * size,
          0,
          y + 0.34 * size,
          size * 0.52,
          y + 0.06 * size,
        ])
        .fill(rail)
      under
        .poly([
          -size * 0.6,
          y + 0.21 * size,
          0,
          y + size,
          size * 0.6,
          y + 0.21 * size,
          0,
          y + 0.54 * size,
        ])
        .fill(fill)
    } else {
      const logo = lettering(body, 0, y, size * 1.72, mirrored, fill)
      roofLogos.push({ logo, y })
      logo.text = network ? (network.glyph ?? chain[0].toUpperCase()) : chain === 'ltc' ? 'Ł' : '₿'
    }
  }
  if (chain === 'arb' || chain === 'base') {
    const badge = lettering(body, 0, 274, 10, mirrored)
    badge.text = chain === 'arb' ? 'ARB' : 'BASE'
  } else {
    emblem(middle, 138, 23)
    emblem(rear, 274, 8)
  }
  const bulbs = new Graphics()
  if (winter) {
    body.addChild(bulbs)
    for (let j = 0; j < 12; j++) {
      front.circle(-39 + 7 * j, -5 + Math.sin(j), 3.5).fill(0xf7fcff)
      for (const s of [-1, 1])
        bulbs.circle(s * 46, 92 + j * 13, 2.3).fill([0xe73442, 0xffce49, 0x53ffc7][j % 3])
    }
    middle.circle(0, 139, 34).stroke({ color: 0x136343, width: 6 })
    for (let i = 0; i < 10; i++)
      middle
        .circle(Math.cos(0.628 * i) * 34, 139 + Math.sin(0.628 * i) * 34, 2.5)
        .fill(i % 2 ? 0xff3642 : 0xffde8d)
  }
  // The tread slides out from under the chassis. Only the leaves move
  // along the side tracks, uncovering a fixed sill and recessed floor.
  let rearStep: Graphics
  const rearTrack = new Container()
  body.addChild(rearTrack)
  const doors = [64, rearDoorY].map((y) => {
    const h = doorHalfSpan
    const step = new Graphics()
    if (y === rearDoorY) rearStep = step
    step.visible = false
    step.position.set(-52, y)
    step.roundRect(0, -h, 12, 2 * h, 3).fill(dark)
    step.roundRect(1, -h + 2, 10, 2 * h - 4, 2).fill(glass)
    step.roundRect(1, -h + 3, 2, 2 * h - 6, 1).fill(paper)
    body.addChildAt(step, body.getChildIndex(shell))
    const frame = y === rearDoorY ? rear : front
    frame.rect(-52, y - h, 13, 2 * h).fill(dark)
    frame.rect(-49, y - h + 2, 10, 2 * h - 4).fill(matrix ? 0x09492b : 0x374752)
    frame.rect(-51, y - h + 3, 1.5, 2 * h - 6).fill(rail)
    const track = y === rearDoorY ? rearTrack : body
    const leaves = [-1, 1].map((sign) => {
      const panel = new Graphics()
      panel.position.set(-52, y)
      panel.scale.y = sign
      // The backing covers the full recess. Keep the glass, handle and
      // seam inside the outer 10 units so they clear the count plate.
      panel.rect(0, 0, 13, h).fill(base)
      panel.roundRect(2, 4, 5, h - 8, 1.5).fill({ color: glass, alpha: 0.85 })
      panel.rect(2, 4, 1, h - 8).fill({ color: rail, alpha: 0.65 })
      panel.rect(1, 0, 9, 1).fill(deep)
      panel.rect(8, 2, 1.5, 4).fill(paper)
      track.addChild(panel)
      return panel
    })
    let previous = 0
    return (open: number) => {
      if (open === previous) return
      previous = open
      const travel = h * smooth(open / 0.86)
      step.visible = open > 0.48
      step.x = -52 - 10 * smooth((open - 0.48) / 0.52)
      leaves[0].y = y - travel
      leaves[1].y = y + travel
    }
  })
  const brakes = new Graphics()
  for (const s of [-1, 1])
    brakes.roundRect(s * 39 - 7, 272, 14, 7, 1.5).fill(matrix ? 0xb7ffb1 : 0xf52b49)
  body.addChild(brakes)
  skin?.bus?.({ front, shell, rear, chain })
  // One long body with fixed-size hardware. The map sits above the folds
  // so even the largest tile remains a single, continuous hit target.
  const extra = parked ? 0 : extension(chain)
  const joints = extra
    ? [1, 2].map(() => {
        const hinge = new Graphics()
        body.addChild(hinge)
        hinge.roundRect(-52, -14, 104, 28, 3).fill(dark)
        for (let y = -11; y <= 11; y += 5)
          hinge.rect(-50, y, 100, 2).fill(matrix ? 0x157950 : 0x61707b)
        for (const sign of [-1, 1]) {
          hinge.roundRect(-50, sign * 17 - 2, 99, 4, 1).fill(deep)
          hinge.rect(-47, sign * 17 - 2, 93, 1.4).fill(rail)
          for (const side of [-1, 1]) {
            hinge.roundRect(side * 50 - 3, sign * 39 - 12, 6, 24, 2).fill(dark)
            hinge.rect(side * 48 - 1, sign * 39 - 9, 2, 18).fill(rail)
          }
        }
        return hinge
      })
    : []
  const ruler = extra ? new Graphics() : undefined
  const gauge = extra ? new Graphics() : undefined
  const vents = extra ? new Graphics() : undefined
  if (ruler && gauge && vents) {
    body.addChild(vents, ruler, gauge)
    for (const y of [-6, 0, 6]) vents.roundRect(-17, y, 34, 3, 1).fill(deep)
    for (const part of roofLogos) part.logo.rotation = mirrored ? 0.22 : -0.22
  }
  const interior = cabin(body, matrix, network?.symbol === 'xmr', extra)
  const board = new Graphics()
  body.addChild(board)
  const label = lettering(body, 0, 19, 17, mirrored, matrix ? 0xbaffdc : 0xffffff)
  const estimate = lettering(body, 0, 119, 13, mirrored, 0xc6d9ef)
  estimate.text = 'Estimated'
  const occupancy = lettering(body, 0, 141, 15, mirrored)
  const units = lettering(body, 0, 162, 11, mirrored, 0xa5c3e2)
  units.text = 'of 1M vB'
  // Counter-mirror the plate, like its label, so capacity always fills left to right.
  board.scale.x = mirrored ? -1 : 1
  const filled = skin?.progress ?? (matrix ? 0x09653e : 0x136d65)
  let lastWidth = -1
  let lastAggregate = -1
  function dashboard(load: number, reveal: number, selected: boolean, aggregate: boolean) {
    glow.visible = mirrorGlow.visible = selected
    const fraction = Math.max(0, Math.min(load, 1))
    const width = Math.round(78 * fraction)
    const kVB = aggregate && reveal > 0 ? Math.round(1000 * fraction) : -1
    if (width === lastWidth && kVB === lastAggregate) return
    lastWidth = width
    lastAggregate = kVB
    board.clear().roundRect(-39, 4, 78, 30, 5).fill(dark)
    if (width > 0) board.roundRect(-39, 4, width, 30, Math.min(5, width / 2)).fill(filled)
    estimate.visible = occupancy.visible = units.visible = kVB >= 0
    if (kVB >= 0) {
      board.roundRect(-39, 39, 78, 206, 5).fill(dark)
      occupancy.text = kVB + ' kvB'
    }
  }
  // Only the painted shell changes length. Hardware travels with its end.
  let lastTrim = NaN,
    lastGauge = -1
  function resize(trim: number, load = 1) {
    const length = 284 - trim
    const open = trim < -180
    if (ruler && gauge && vents) {
      const height = 206 - trim
      const used = Math.round(height * load * 4) / 4
      if (trim === lastTrim && used === lastGauge) return
      ruler.visible = gauge.visible = open
      if (open && trim !== lastTrim) {
        ruler.clear()
        for (let i = 0; i < 32; i++) {
          const major = i % 4 === 0
          ruler
            .roundRect(42, 39 + (i * height) / 32, major ? 5 : 3, major ? 2.5 : 1.5, 0.7)
            .fill({ color: rail, alpha: major ? 1 : 0.72 })
        }
      }
      if (open) {
        gauge.clear()
        if (used > 0) gauge.rect(41, 39, 1.5, used).fill(paper)
      }
      lastGauge = used
      joints.forEach((hinge, i) => {
        hinge.visible = open
        hinge.y = (length * (i + 1)) / 3
        hinge.alpha = smooth((-trim - 180) / 110)
      })
      vents.visible = trim < -320
      vents.y = length * 0.81
      // Articulated bodies keep the same corner radius as the short buses.
      if (trim !== lastTrim && (trim < 0 || lastTrim < 0)) {
        const h = Math.max(0, -trim)
        shell
          .clear()
          .roundRect(-52, -3, 104, 293 + h, 9)
          .fill(deep)
          .roundRect(-52, -7, 101, 290 + h, 9)
          .fill(base)
        glow
          .clear()
          .roundRect(-56, -7, 112, 301 + h, 13)
          .roundRect(-56, -11, 109, 298 + h, 13)
          .fill(hoverColor)
      }
    }
    lastTrim = trim
    const stretch = extra ? Math.max(0, trim) : trim
    shell.scale.y = 1 - stretch / 297
    shell.y = -7 * (1 - shell.scale.y)
    glow.scale.y = 1 - stretch / 305
    glow.y = -11 * (1 - glow.scale.y)
    shadow.scale.y = 1 - trim / 294
    rearStep.y = rearDoorY - trim
    rear.y = rearTrack.y = brakes.y = -trim
    middle.y = -trim / 2
    bulbs.scale.y = 1 - Math.max(0, trim) / 170
    bulbs.y = 92 * (1 - bulbs.scale.y) - Math.min(0, trim) / 2
    for (const { logo, y } of roofLogos) logo.y = y - (y > 200 ? trim : -middle.y)
    interior.resize(trim < 0 ? -occupiedExtra(-trim, load) : trim)
  }
  return {
    body,
    label,
    interior,
    doors,
    resize,
    brakes,
    destination: '',
    doorProgress: 0,
    dashboard,
  }
}
