import { canvasHover } from './canvasHover.mjs'
import type { Network } from './mods/types'
import { layers } from './mods/layers'
import { visualMask } from './mods/visuals.mjs'
import type { Skin, Running, StreetTarget } from './mods/sdk'
import type { laneScroll } from './laneScroll.mjs'
import { blockTooltip, transactionTooltip } from './blockHover.mjs'
import { exchangeLayer } from './exchangeLayer'
import { laneLink } from './laneLink'
import { morphSheet } from './morphSheet'
import { walkingDiameter } from './tileMorph.mjs'
import { cabinView, pendingMapEnabled } from './cabinMap.mjs'
import { confirmedMap } from './cabinTiles'
import { streetSignal } from './streetSignal'
import { pavement } from './streetPaint.mjs'
import { depot } from './depot'
import { entryDistance, bayPitch, depotLimit, handoff, historyProgress } from './depotLayout.mjs'
import { applyWalkPose } from './walkPose.mjs'
import { gaits, isabella } from './passengerV3.mjs'
import { focusColor, filterColor, followColor, isFollowed } from './highlights.mjs'
import { borderScale } from './outlines'
import { lightOffset, marketExitX, threshold, curbX } from './streetLayout.mjs'
import { marketSigns } from './marketSigns'
import { transactionScale } from './encoding.mjs'
import { waitingLabel } from './gasEstimate.mjs'
import { district, boulevardBus, drawTrace } from './boulevard'
import { streetMarker, type Spotlight } from './spotlight'
import { boulevardView, previewScroll, marqueeClock } from './boulevardData.mjs'
import { walkingSheet } from './boulevardPeople'
import { venues, projectAddress } from './venues.mjs'
import { marketLayout, overMarket, projects } from './market.mjs'
import type { Shop } from './storefront'
import { identity, footsteps } from './crowd.mjs'
import { BUS_X, seat, confirmedY } from './boarding.mjs'
import {
  confirmedTrim,
  overBus,
  fleet,
  STOP,
  PITCH as basePitch,
  extension,
  occupiedExtra,
  tailTransitions,
  smooth,
  vehicleY,
} from './fleet.mjs'
import { traffic, type Traffic } from './traffic'
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js'
import type { Block } from './live'
import { clamp } from './model.mjs'
import { POOL } from './motion.mjs'
import { plainStyle, type Rider, type Chain, type Pipeline } from './features'

type Controls = {
  network?: Network
  single: boolean
  linkHot: boolean
  roadHover: boolean
  registry: Record<string, { name: string }>
  options: {
    roofs: boolean
    tileCabins: boolean
    showMaps: boolean
    theme: 'Default' | 'Holiday' | 'Matrix'
    motion: boolean
    fps: number
  }
  watch: string[]
  spotlight?: Spotlight
  locate?: { id: string }
  highlights?: Set<string>
  archive: Block[]
  browse: (on: boolean) => void
  inspect: (block: Block, id: string) => void
  estimate?: string
  price?: number
  head: Block | null
  live?: Traffic
  time: number
  features: Pipeline
  mods: Running[]
  skin?: Skin
  focus: string
}
function draw(parent: Container) {
  const g = new Graphics()
  parent.addChild(g)
  return g
}
function text(
  parent: Container,
  value: string,
  x: number,
  y: number,
  size: number,
  color = 0xffffff,
) {
  const t = new Text({
    text: value,
    style: { fontFamily: 'Arial', fontSize: size, fontWeight: 'bold', fill: color },
    resolution: 2,
  })
  t.anchor.set(0.5)
  t.position.set(x, y)
  parent.addChild(t)
  return t
}
const navy = 0x203347
export async function street(
  host: HTMLElement,
  getChain: () => Chain | undefined,
  mirrored: boolean,
  controls: (chain: Chain) => Controls,
  pick: (chain: Chain, id: string) => void,
  lanes: ReturnType<typeof laneScroll>,
  toggle: () => void,
  hover: (on: boolean) => void,
  road: (on: boolean) => void,
  firstFrame?: (chain: Chain, phase: number) => boolean,
) {
  const first = getChain()
  if (!first) return () => {}
  const app = new Application()
  await app.init({
    resizeTo: host,
    antialias: true,
    resolution: Math.min(devicePixelRatio, 2),
    autoDensity: true,
    background: pavement.concrete,
  })
  const releaseHover = canvasHover(app.canvas, app.renderer.events.features)
  host.appendChild(app.canvas)
  const resize = new ResizeObserver(() => {
    if (host.clientWidth && host.clientHeight) app.resize()
  })
  resize.observe(host)
  // Each pane owns one renderer. Switching a coin only replaces its scene.
  let layer: ReturnType<typeof streetLayer> | undefined
  app.ticker.add(() => {
    const chain = getChain()
    if (!chain || !host.clientWidth) return
    const state = controls(chain)
    if (layer?.chain !== chain || layer.network !== state.network) {
      layer?.dispose()
      layer = streetLayer(
        app,
        host,
        chain,
        mirrored,
        (id) => pick(chain, id),
        lanes,
        toggle,
        hover,
        road,
        state.network,
      )
    }
    layer.update(state)
    if (
      firstFrame &&
      app.screen.width &&
      app.screen.height &&
      firstFrame(chain, state.live ? 3 : state.head ? 2 : 1)
    )
      firstFrame = undefined
  })
  return () => {
    releaseHover()
    app.stop()
    resize.disconnect()
    layer?.dispose()
    // Pixi's global batch pools are still in use by the other pane.
    app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true })
  }
}
function streetLayer(
  app: Application,
  host: HTMLElement,
  chain: Chain,
  mirrored: boolean,
  pick: (id: string) => void,
  lanes: ReturnType<typeof laneScroll>,
  toggle: () => void,
  hover: (on: boolean) => void,
  road: (on: boolean) => void,
  network?: Network,
) {
  const extra = extension(chain),
    PITCH = basePitch + extra
  const scene = new Container()
  let skin: Skin | undefined
  let previousMods = false
  const extensions = layers(scene, chain)
  const visuals = visualMask()
  app.stage.addChild(scene)
  const link = laneLink(app.stage, mirrored, toggle, hover)
  const lane = lanes.lane(mirrored ? 1 : 0)
  const land = new Container()
  scene.addChild(land)
  const stream = traffic(chain)
  const marquee = marqueeClock()
  const fleetLayer = new Container()
  scene.addChild(fleetLayer)
  let matrix = false
  let shops: ReturnType<typeof district>
  const privacy = network?.symbol === 'xmr'
  let stores: Shop[] = privacy
    ? []
    : network
      ? (network.shops ?? [{ id: 'network', name: network.name }]).map((shop) => ({
          id: shop.id,
          name: shop.name,
          icon: shop.icon ?? network.glyph ?? shop.name[0],
          color: parseInt((shop.color ?? network.color).slice(1), 16),
        }))
      : venues[chain]
  let marketDirty = true
  let pointer: { x: number; y: number } | undefined
  let cursor: { x: number; y: number } | undefined
  let roadActive = false
  function onRoad(active: boolean) {
    if (active === roadActive) return
    roadActive = active
    road(active)
  }
  function trackPointer(e: PointerEvent) {
    if (e.pointerType === 'touch') return
    pointer = { x: e.clientX, y: e.clientY }
    cursor = e.target === app.canvas ? { x: e.offsetX, y: e.offsetY } : undefined
  }
  function clearPointer() {
    pointer = cursor = undefined
    hovered = seatHover = ''
    hoverBus = -1
    onRoad(false)
  }
  app.canvas.addEventListener('pointerover', trackPointer)
  app.canvas.addEventListener('pointermove', trackPointer)
  app.canvas.addEventListener('pointerleave', clearPointer)
  app.canvas.addEventListener('pointercancel', clearPointer)
  window.addEventListener('blur', clearPointer)
  let oldRegistry: Controls['registry'] | undefined,
    marketHead: Block | null = null
  let leadExtra = 0,
    departingExtra = 0
  let hoverBus = -1,
    seatHover = ''
  const rearDoors = new Map<number, number>()
  const vehicles = new Map<number, number>()
  let marks = new Map<number, Map<string, string>>()
  const matchingBuses = new Set<number>()
  let houseSeats: Set<string> | undefined
  let oldLive: Traffic | undefined,
    oldFilter: Set<string> | undefined,
    oldWatch = '',
    oldGroup: ((rows: Block['rows']) => ReadonlySet<string>) | undefined
  let previousOffset = -1
  const buses: ReturnType<typeof boulevardBus>[] = []
  const cabins = new Map<number, (typeof buses)[number]['interior']>()
  const lookupTile = (index: number, id: string) => cabins.get(index)?.tile(id)
  function ensure(count: number) {
    while (buses.length < count) {
      const bus = boulevardBus(fleetLayer, chain, mirrored, theme, skin, network)
      buses.push(bus)
      bus.body.eventMode = 'static'
      bus.body.cursor = 'pointer'
      // Capture the visible pixel at press time. A feed update can change
      // the roster between pointerdown and pointertap.
      let pressed = ''
      bus.body.on('pointerdown', (e) => {
        const { x, y } = e.getLocalPosition(bus.body)
        const id = bus.interior.pick(x, y)
        pressed = id ? (bus.destination === 'confirmed' ? 'confirmed:' : '') + id : bus.destination
      })
      bus.body.on('pointertap', () => {
        if (pressed) pick(pressed)
        pressed = ''
      })
    }
  }

  const parking = depot(scene, chain, mirrored, network)
  let arrival = -Infinity
  let historyActive = false
  let release: Controls['browse'] | undefined
  let archiveHeight = 0
  let minY = 0
  let departing = false
  let lastLocate: Controls['locate']
  let camera = 0,
    maxY = 0,
    dragY = 0,
    lastCameraTime = 0
  function scroll(amount: number, fresh = false) {
    if (!amount) return
    const now = performance.now()
    lane.scroll(amount, scene.scale.y, now, fresh)
  }
  function wheel(e: WheelEvent) {
    if (!lane.scrollable || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    scroll(e.deltaY * (e.deltaMode === 1 ? 18 : 1))
  }
  let freshTouch = false
  function touch(e: TouchEvent) {
    dragY = e.touches[0].clientY
    freshTouch = true
  }
  function move(e: TouchEvent) {
    if (e.touches.length !== 1) return
    scroll(dragY - e.touches[0].clientY, freshTouch)
    freshTouch = false
    dragY = e.touches[0].clientY
  }
  app.canvas.addEventListener('wheel', wheel, { passive: false })
  app.canvas.addEventListener('touchstart', touch, { passive: true })
  app.canvas.addEventListener('touchmove', move, { passive: true })
  const signs = marketSigns(host, mirrored)
  const signal = streetSignal(host, chain, mirrored, () => pick('bus:0'))
  const scrollButton = document.createElement('button')
  scrollButton.className = 'fleetScroll'
  host.appendChild(scrollButton)
  scrollButton.hidden = true
  scrollButton.textContent = '↓ Back to live'
  scrollButton.onclick = () => {
    lane.move(0)
  }
  let oldLength = 0
  let tail = tailTransitions()
  let head = ''
  const trace = new Graphics()
  trace.eventMode = 'none'
  scene.addChild(trace)
  const seatOutline = new Sprite()
  seatOutline.anchor.set(0.5)
  seatOutline.eventMode = 'none'
  scene.addChild(seatOutline)
  const crowd = new Container()
  crowd.sortableChildren = true
  scene.addChild(crowd)
  let hovered = ''
  let tipWidth = 0,
    tipHeight = 0,
    tipViewport = 0
  const peek = document.createElement('div')
  peek.className = 'passengerPeek'
  peek.hidden = true
  host.appendChild(peek)
  const sheet = walkingSheet(privacy)
  const morphs = morphSheet()
  function makePerson(slot: number) {
    const body = new Container()
    crowd.addChild(body)
    const shade = new Sprite(sheet.shoe)
    shade.anchor.set(0.5)
    shade.position.set(lightOffset(mirrored, 3), 18)
    shade.width = 25
    shade.height = 7
    shade.tint = 0x352017
    shade.alpha = 0.23
    body.addChild(shade)
    const ring = privacy
      ? draw(body)
          .ellipse(0, -24, 12, 3.4)
          .stroke({ color: 0xffb531, width: 2.8 })
          .ellipse(0, -25, 12, 3.4)
          .stroke({ color: 0xfffbcb, width: 1.6 })
      : undefined
    const halo = draw(body)
    const tile = new Sprite(Texture.WHITE)
    tile.anchor.set(0.5)
    tile.visible = false
    body.addChild(tile)
    const border = new Sprite()
    border.anchor.set(0.5)
    border.eventMode = 'none'
    body.addChild(border)
    const feet = [-1, 1].map((sign) => {
      const foot = new Sprite(sheet.shoe)
      foot.anchor.set(0.5)
      body.addChild(foot)
      return { foot, sign }
    })
    const person = new Sprite()
    person.anchor.set(0.5)
    body.addChild(person)
    const tag = text(body, '', 0, -24, 14, matrix ? 0xadffcb : navy)
    let id = ''
    body.eventMode = 'static'
    body.cursor = 'pointer'
    body.on('pointerover', (e) => {
      if (e.pointerType === 'mouse') hovered = id
    })
    body.on('pointerout', () => {
      if (hovered === id) hovered = ''
    })
    let pressed = ''
    body.on('pointerdown', () => {
      pressed = id
    })
    body.on('pointertap', () => {
      if (pressed) pick(slot >= POOL && slot < 2 * POOL ? 'confirmed:' + pressed : pressed)
      pressed = ''
    })
    return {
      body,
      halo,
      ring,
      border,
      tile,
      shade,
      feet,
      person,
      tag,
      get id() {
        return id
      },
      setId(value: string) {
        if (id && id !== value && hovered === id) hovered = ''
        id = value
      },
    }
  }
  const people: ReturnType<typeof makePerson>[] = []
  const exchange = exchangeLayer(scene, pick, morphs, privacy)
  const marker = streetMarker(scene, sheet, 0)
  let fade = 1
  let lastPreview: Spotlight | undefined
  let viewport: DOMRect | undefined
  let lastY: number | undefined
  let checkedBlock: Block | undefined
  let confirmedRank = -1
  let theme: Controls['options']['theme'] = 'Default'
  let oldW = 0,
    oldH = 0
  let lastStreet: Traffic | undefined
  let interiors: Traffic | undefined
  function update(controls: Controls) {
    const { time, features, focus, watch, highlights, options } = controls
    if (lastStreet !== controls.live) {
      lastStreet = controls.live
      interiors = chain === 'eth' && lastStreet ? cabinView(lastStreet) : lastStreet
    }
    const live = interiors
    const preview = controls.spotlight
    const target = preview?.chain === chain ? preview.id : ''
    if (lastPreview !== preview) {
      lastPreview = preview
      lastY = checkedBlock = undefined
      confirmedRank = -1
    }
    if (app.ticker.maxFPS !== options.fps) app.ticker.maxFPS = options.fps
    const w = app.screen.width,
      h = app.screen.height
    if (!w || !h) return
    const count = live?.buses.length ?? 0
    const now = performance.now()
    const dt = Math.min(100, app.ticker.lastTime - lastCameraTime)
    lastCameraTime = app.ticker.lastTime
    const view = boulevardView(w, h, controls.single)
    const { scale, top } = view
    const H = h / scale
    if (!target) viewport = undefined
    else if (!viewport || w !== oldW || H !== oldH) viewport = app.canvas.getBoundingClientRect()
    const fleetHeight = count > 1 || (count && extra) ? count * PITCH + 165 : 0
    const watchKey = watch.join()
    const layout = marketLayout(view.left)
    let rebuild = false
    if (
      chain === 'eth' &&
      (oldRegistry !== controls.registry ||
        controls.head !== marketHead ||
        live !== oldLive ||
        watchKey !== oldWatch)
    ) {
      marketDirty = true
      oldRegistry = controls.registry
      marketHead = controls.head
    }
    // Coalesce all feed changes while inspecting a shop. Read the latest
    // snapshot once on leave, even if no further feed event arrives.
    if (chain === 'eth' && marketDirty) {
      let held = false
      if (pointer && shops) {
        const rect = app.canvas.getBoundingClientRect()
        const distance = mirrored ? rect.right - pointer.x : pointer.x - rect.left
        held = overMarket(layout, stores.length, view, camera, distance, pointer.y - rect.top)
      }
      if (!held) {
        marketDirty = false
        const next = projects(controls.registry, live?.pool, controls.head, watch, stores)
        rebuild =
          next.length !== stores.length ||
          next.some(
            (v, i) =>
              stores[i]?.id !== v.id ||
              stores[i]?.address !== v.address ||
              stores[i]?.color !== v.color ||
              stores[i]?.icon !== v.icon ||
              stores[i]?.nft !== v.nft ||
              stores[i]?.logo !== v.logo ||
              stores[i]?.name !== v.name,
          )
        if (rebuild) stores = next
      }
    }
    const districtHeight = layout.height(stores.length)
    const queueHeight = stream.queueHeight(live?.seats.outside ?? 0)
    maxY = Math.max(0, Math.max(fleetHeight, districtHeight, queueHeight) - H - top)
    const archive = controls.archive
    minY = -depotLimit(archive)
    lane.bounds(minY, maxY)
    if (controls.locate !== lastLocate) {
      lastLocate = controls.locate
      if (lastLocate) lane.move((live?.seats.assignments.get(lastLocate.id) ?? 0) * PITCH)
    }
    const latest = archive[0]?.height ?? 0
    if (latest !== archiveHeight) {
      const advance = latest - archiveHeight
      const shift = advance * bayPitch
      const anchored = !lanes.linked && lane.y < -entryDistance - 60
      if (anchored && advance > 0 && advance < 12) {
        lane.move(lane.y - shift)
        camera -= shift
      }
      arrival = advance === 1 && options.motion && !anchored ? time : -Infinity
    }
    archiveHeight = latest
    const targetY = lane.y
    const browsing = targetY < 0
    if (historyActive !== browsing) {
      historyActive = browsing
      scrollButton.hidden = !browsing
      release = controls.browse
      release(historyActive)
    }
    const projection = target ? live?.seats.assignments.get(target) : undefined
    const previewY = lastY ?? (projection == null ? undefined : STOP + projection * PITCH + 142)
    const goal = previewScroll(targetY, previewY, view, H, maxY)
    camera += (goal - camera) * (options.motion ? 1 - Math.exp(-dt / 115) : 1)
    if (Math.abs(camera - goal) < 0.2) camera = goal
    fade +=
      ((preview?.marker.radius ? 0.16 : 1) - fade) * (options.motion ? 1 - Math.exp(-dt / 55) : 1)
    if (fade > 0.999) fade = 1
    marker.hide()
    lastY = undefined
    let location = ''
    function highlight(x: number, y: number, diameter: number, label: string, seated = false) {
      lastY = y
      if (y < offset || y > offset + H || !preview || !viewport) return
      location = label
      const radius = Math.max(21 / scale, diameter * 0.56 + 3)
      // Share screen coordinates with floating windows only during a preview.
      preview.marker.x = Math.round(viewport.left + scene.x + scene.scale.x * x)
      preview.marker.y = Math.round(viewport.top + (y - offset) * scale)
      preview.marker.radius = Math.ceil(radius * scale + 4)
      marker.show(
        x,
        y,
        radius,
        options.motion ? Math.sin(time * 5) : 0,
        matrix,
        seated ? target : undefined,
        isFollowed(watch, target, live?.seats.rows.get(target)),
      )
    }
    const offset = top + camera
    scene.scale.set(mirrored ? -scale : scale, scale)
    scene.x = !mirrored ? w - view.right * scale : view.right * scale
    scene.y = -offset * scale
    const worldX = cursor ? (cursor.x - scene.x) / scene.scale.x : -Infinity
    onRoad(!controls.single && worldX >= curbX)
    link.draw(
      w,
      h,
      controls.single,
      lanes.linked,
      controls.linkHot,
      options.theme === 'Matrix',
      controls.roadHover || roadActive,
    )
    const mouseX = worldX - BUS_X
    const mouseY =
      cursor &&
      !preview &&
      !controls.linkHot &&
      !hovered &&
      Math.abs(mouseX) <= 52 &&
      !exchange.at(worldX, cursor.y / scale + offset)
        ? cursor.y / scale + offset
        : -Infinity
    if (previousOffset !== offset || w !== oldW || H !== oldH) {
      signs.move(scene.x, scene.y, scale, offset, H)
      if (String(chain) === 'xmr') {
        host.style.setProperty('--guide-inset', Math.round((view.right - 205) * scale) + 'px')
        host.style.setProperty('--guide-y', Math.round((120 - camera) * scale) + 'px')
        host.style.setProperty('--guide-size', Math.round(Math.max(32, 58 * scale)) + 'px')
      }
      signal.move(scene.x + scene.scale.x * (curbX + 4), (3 - camera) * scale, scale)
      previousOffset = offset
    }
    if (w !== oldW || H !== oldH) {
      host.style.setProperty('--lane-x', Math.round(scene.x + scene.scale.x * BUS_X) + 'px')
    }
    const length = Math.max(H, Math.ceil((Math.max(camera, lane.max) + H + top) / 210) * 210)
    // Keep the existing district when the queue shrinks. Grow the
    // ground in chunks, independently of the storefront display objects.
    if (
      !shops ||
      rebuild ||
      w !== oldW ||
      H !== oldH ||
      theme !== options.theme ||
      skin !== controls.skin
    ) {
      if (theme !== options.theme || skin !== controls.skin) {
        skin = controls.skin
        hoverBus = -1
        seatHover = ''
        theme = options.theme
        matrix = theme === 'Matrix'
        // Rebuild only the pooled artwork. Fleet timing, queue and camera stay live.
        for (const bus of buses) {
          bus.interior.destroy()
          bus.body.destroy({ children: true })
        }
        buses.length = 0
        for (const p of people) if (p) p.tag.style.fill = matrix ? 0xadffcb : navy
      }
      shops?.destroyFronts()
      land.removeChildren().forEach((x) => x.destroy({ children: true }))
      oldLength = length
      shops = district(
        land,
        crowd,
        theme,
        chain,
        mirrored,
        view.left,
        view.right,
        length,
        pick,
        stores,
        marquee,
        skin,
      )
      signs.update(stores, shops.layout, offset, H)
      oldW = w
      oldH = H
    } else if (length > oldLength) {
      oldLength = length + 840
      shops.extend(oldLength)
    }
    if (seatHover && live?.seats.assignments.get(seatHover) !== hoverBus) seatHover = ''
    const selected = preview ? target : hovered || seatHover || focus
    const districtState = shops.update(
      live,
      controls.head,
      offset,
      H,
      selected,
      time,
      options.motion,
    )
    const activeBus: number | undefined = live?.seats.assignments.get(selected)
    const house = districtState.hover
    const houseFilter = chain !== 'ltc' && house >= 0
    const confirmedGroup = shops.confirmedFilter(houseFilter ? house : -1)
    const doorFor = (r: Rider) => {
      if (privacy) {
        const key = identity(r.id)
        const y = 145 + (key % Math.max(80, Math.floor(H * 0.8)))
        return { x: view.left + 16 + (key % 56), y, aisleY: y + 14 }
      }
      const i = shops.slot(r)
      return i < 0 ? undefined : shops.layout.door(i)
    }
    const origin = districtState.origin < 0 ? undefined : shops.layout.door(districtState.origin)
    if (
      rebuild ||
      live !== oldLive ||
      oldFilter !== highlights ||
      oldWatch !== watchKey ||
      oldGroup !== confirmedGroup
    ) {
      marks = new Map()
      matchingBuses.clear()
      houseSeats = houseFilter ? new Set() : undefined
      if (live && (watch.length || highlights || houseSeats)) {
        const following = new Set(watch)
        for (const row of live.seats.rows.values()) {
          const index = live.seats.assignments.get(row.id)
          if (index == null) continue
          const pinned =
            following.has(row.id) ||
            following.has(row.from ?? '') ||
            following.has(row.to ?? '') ||
            (following.size > 0 && following.has(projectAddress(row.to)))
          if (houseSeats && shops.slot(row) === house) {
            houseSeats.add(row.id)
            matchingBuses.add(index)
          }
          if (pinned || highlights?.has(row.id)) {
            const colors = marks.get(index) ?? new Map()
            colors.set(row.id, pinned ? focusColor(true) : filterColor)
            marks.set(index, colors)
          }
        }
      }
      oldLive = live
      oldFilter = highlights
      oldWatch = watchKey
      oldGroup = confirmedGroup
    }
    vehicles.clear()
    let doorY: number | undefined
    stream.update(
      controls.live,
      time,
      H + top,
      watch,
      doorFor,
      controls.locate?.id,
      target,
      options.tileCabins ? lookupTile : undefined,
      options.motion,
    )
    cabins.clear()
    stream.rearDoors(time, rearDoors)
    const age = options.motion ? stream.age(time) : Infinity
    const movement = fleet(age, extra)
    if (live && head !== live.block.id) departingExtra = leadExtra
    if (live?.buses.length) leadExtra = extension(chain, live.buses[0].load)
    const trim = live ? confirmedTrim(live.block, age, departingExtra) : 0
    signal.update(
      controls.head,
      time,
      movement.signal,
      !!live,
      !!live?.buses.length,
      controls.estimate,
    )
    // Transfer the departing bus to history at the same centre and
    // speed. All earlier blocks move one space forward as it arrives.
    const elapsed =
      options.motion && Number.isFinite(arrival) ? (live ? age : time - arrival) : Infinity
    const inDepot = parking.draw(
      archive,
      offset,
      H,
      theme,
      controls.inspect,
      historyProgress(elapsed),
      options.tileCabins,
      mouseY,
      confirmedGroup,
      skin,
    )
    departing = !!live && movement.departing && (!inDepot || elapsed < handoff)
    if (target && departing && live && checkedBlock !== live.block) {
      checkedBlock = live.block
      confirmedRank = live.block.rows.findIndex((row) => row.id === target)
    }
    if (!live && head) tail = tailTransitions()
    const shifted = !!head && live?.block.id !== head
    const slots = tail(live?.buses ?? [], time, shifted)
    head = live?.block.id ?? ''
    // Keep a small pool of display objects. The rest of the fleet exists
    // in the forecast and is drawn as its stretch of road enters view.
    const first = Math.max(0, Math.floor((offset - movement.front - 315 - extra) / PITCH))
    const visible = Math.min(Math.max(0, slots.length - first), Math.ceil(H / PITCH) + 3)
    // Repick against the painted position each frame. The bus and its contents
    // can both move under a stationary pointer.
    hoverBus = -1
    seatHover = ''
    let historyHit = parking.hit
    ensure(visible + 1)
    for (let i = 0; i < buses.length; i++) {
      const bus = buses[i]
      if (!live) {
        bus.body.visible = false
        continue
      }
      const leaving = i === 0
      const index = first + i - 1
      if (leaving ? !departing : i > visible) {
        bus.body.visible = false
        continue
      }
      const slot = slots[index]?.row
      const y = leaving
        ? movement.leaving
        : vehicleY(movement.front, index, slots[index].progress, PITCH)
      const entry = leaving ? 0 : y - (movement.front + index * PITCH)
      bus.body.alpha = leaving ? 1 : slots[index].alpha
      bus.body.eventMode = leaving || index < live.buses.length ? 'static' : 'none'
      bus.destination = leaving ? 'confirmed' : index < live.buses.length ? 'bus:' + index : ''
      bus.body.visible = y + 300 + extra > offset && y < offset + H + 12
      if (!leaving && bus.destination) vehicles.set(index, y)
      if (!bus.body.visible) continue
      bus.body.position.set(BUS_X, y)
      const fill = clamp(leaving ? live.block.used / live.block.limit : slot.load)
      const bodyTrim = leaving ? trim : -extension(chain, fill)
      if (leaving || extra) bus.resize(bodyTrim, fill)
      const pointed = !!bus.destination && overBus(mouseY, y, bodyTrim)
      if (pointed) {
        if (leaving) historyHit = { block: live.block, top: y, interior: bus.interior }
        else hoverBus = index
      }
      if (!leaving && index === activeBus) doorY = y + 64
      const targetOpen = leaving
        ? movement.closing
        : entry > 1
          ? 0
          : stream.arrivals.has(index)
            ? 1
            : index === 0
              ? movement.doors
              : 0
      // The lead vehicle has a timed closing sequence. Other doors ease
      // between states as their first and last incoming trips change.
      const stepLimit = dt / 340
      bus.doorProgress =
        leaving || !options.motion
          ? targetOpen
          : bus.doorProgress +
            Math.max(-stepLimit, Math.min(stepLimit, targetOpen - bus.doorProgress))
      bus.doors[0](bus.doorProgress)
      bus.doors[1](rearDoors.get(leaving ? -1 : index) ?? 0)
      bus.brakes.visible = leaving ? age < 0.38 : movement.brakes && entry < 64
      const passengers = leaving ? live.block.rows.length : slot.count
      const title = leaving ? '#' + live.block.height : passengers.toLocaleString('en-US') + ' tx'
      if (bus.label.text !== title) {
        bus.label.text = title
        bus.label.scale.x = (mirrored ? -1 : 1) * Math.min(1, 72 / bus.label.getLocalBounds().width)
      }
      const confirmed = leaving && !!target && confirmedRank >= 0
      const includedMap =
        leaving && options.tileCabins
          ? confirmedMap(live.block.rows, chain === 'eth', mirrored)
          : undefined
      const asMap = includedMap || (!leaving && pendingMapEnabled(options, slot))
      const inspecting =
        (options.tileCabins ? leaving || options.showMaps : options.roofs) ||
        confirmed ||
        pointed ||
        (!leaving && (activeBus === index || matchingBuses.has(index) || marks.has(index)))
      const boarding = !leaving && (rearDoors.has(index) || stream.arrivals.has(index))
      // Ease automatic cutaways so short gaps between arrivals don't flash the roof.
      const previous = bus.interior.inside.visible ? bus.interior.inside.alpha : 0
      const reveal = inspecting
        ? 1
        : leaving
          ? stream.boarders.size || rearDoors.has(-1)
            ? smooth(stream.elapsed(time) / 0.18)
            : 0
          : options.motion && theme === 'Default'
            ? clamp(previous + (boarding ? dt / 130 : -dt / 220))
            : boarding
              ? 1
              : 0
      const roster = leaving ? live.block.rows : bus.destination ? slot.ids : undefined
      // A retiring tail slot loses its destination before it fades away.
      // Never flash an estimate or expose the previous occupants there.
      const aggregate = chain === 'ltc' && !!bus.destination && !roster
      bus.interior.inside.visible = reveal > 0 && !!roster
      bus.interior.inside.alpha = reveal
      bus.interior.passengers.alpha =
        fade * (theme === 'Default' && !inspecting && !leaving ? 0.72 : 1)
      if (reveal > 0 && roster)
        bus.interior.update(
          leaving ? 0 : index,
          passengers,
          roster,
          leaving ? stream.boarders : stream.arriving,
          includedMap?.rows ?? live.seats.rows,
          leaving ? undefined : marks.get(index),
          leaving ? confirmedGroup?.(live.block.rows) : houseSeats,
          now,
          options.motion && !shifted && !leaving && previous > 0,
          includedMap ??
            (asMap
              ? { ids: slot.ids!, eth: chain === 'eth', base: slot.base, mirrored }
              : undefined),
        )
      if (!leaving && hoverBus === index) seatHover = bus.interior.pick(mouseX, mouseY - y)
      if (roster && asMap && reveal > 0) cabins.set(leaving ? -1 : index, bus.interior)
      if (confirmed && !stream.boarders.has(target)) {
        const spot = bus.interior.tile(target) ?? bus.interior.position(target)
        if (spot)
          highlight(
            BUS_X + spot.x,
            y + spot.y,
            Math.min(spot.diameter, 34),
            'Confirmed · #' + live.block.height,
            true,
          )
      }
      bus.dashboard(fill, reveal, pointed || (!leaving && index === activeBus), aggregate)
    }
    if (trace.visible) trace.clear()
    trace.visible = false
    // Resolve mod visibility before generating route geometry. Tile selection
    // and the transaction's hit target are independent of the route.
    let seatPath: (() => void) | undefined
    let walkingPath: (() => void) | undefined
    let tileOutline: (() => void) | undefined
    seatOutline.visible = false
    let showPeek = false
    function tip(title: string, x?: number, y?: number) {
      const changed = peek.textContent !== title
      if (changed) peek.textContent = title
      if (peek.hidden) peek.hidden = false
      if (changed || tipViewport !== w) {
        tipWidth = peek.offsetWidth
        tipHeight = peek.offsetHeight
        tipViewport = w
      }
      const px = x == null ? cursor!.x : scene.x + scene.scale.x * x
      const py = y == null ? cursor!.y - 17 : (y - offset - 27) * scale
      const left = Math.round(Math.max(tipWidth / 2 + 4, Math.min(w - tipWidth / 2 - 4, px)))
      const below = py < tipHeight + 3 && y == null
      peek.classList.toggle('below', below)
      peek.style.setProperty('--arrow', px - left + 'px')
      peek.style.left = left + 'px'
      peek.style.top =
        (below ? Math.round(cursor!.y + 19) : Math.max(tipHeight + 3, Math.round(py))) + 'px'
      showPeek = true
    }
    function outline(id: string, sx: number, sy: number, diameter: number, color: string) {
      seatOutline.visible = true
      seatOutline.texture = sheet.border(id, 0, true)
      seatOutline.tint = color
      seatOutline.position.set(sx, sy)
      seatOutline.width = seatOutline.height = diameter * borderScale
    }
    function showBlockHit(hit: NonNullable<typeof historyHit>) {
      const { block, top, interior } = hit
      const id = interior.pick(mouseX, mouseY - top)
      const row = id ? confirmedMap(block.rows, chain === 'eth', mirrored).rows.get(id) : undefined
      const tile = interior.tile(id)
      const spot = tile ?? interior.position(id)
      if (!row || !spot) {
        tip(blockTooltip(chain, controls.price, { block, network }))
        return
      }
      const followed = isFollowed(watch, id, row)
      const color = focusColor(followed)
      const sx = BUS_X + spot.x,
        sy = top + spot.y
      const coinbase = !network && chain !== 'eth' && block.rows[0]?.id === id
      tip(
        transactionTooltip(
          chain,
          row,
          block.height,
          true,
          stores[shops.slot(row)]?.name,
          row.fee,
          coinbase,
          network,
        ),
      )
      if (tile) {
        tileOutline = () => {
          trace.visible = true
          trace.rect(sx - tile.w / 2, sy - tile.h / 2, tile.w, tile.h).stroke({ color, width: 1.7 })
        }
        marker.show(BUS_X - 84, sy, 20 / scale, 0, matrix, id, followed)
      } else outline(id, sx, sy, spot.diameter, color)
    }
    function markSeat(id: string, index: number) {
      const y = vehicles.get(index)
      if (y == null || !live || stream.arriving.has(id)) return
      const color = focusColor(isFollowed(watch, id, live.seats.rows.get(id)))
      const tile = lookupTile(index, id)
      const spot =
        tile ??
        buses[index - first + 1]?.interior.position(id) ??
        seat(
          identity(id),
          live.buses[index].count,
          live.seats.rows.get(id),
          live.seats.ranks.get(id),
          occupiedExtra(extension(chain, live.buses[index].load), live.buses[index].load),
        )
      const sx = BUS_X + spot.x,
        sy = y + spot.y
      seatPath = () => {
        trace.visible = true
        if (districtState.origin >= 0)
          drawTrace(trace, 355, y + 64, origin, undefined, matrix, color)
        trace
          .moveTo(355, y + 64)
          .lineTo(BUS_X, y + 64)
          .lineTo(sx, sy)
          .stroke({ color, width: 2.5 })
      }
      if (seatHover === id) {
        const row = live.seats.rows.get(id)
        const name = row && stores[shops.slot(row)]?.name
        if (row)
          tip(
            transactionTooltip(
              chain,
              row,
              live.block.height + index + 1,
              false,
              name,
              tile?.rate ?? row.fee,
              false,
              network,
            ),
          )
      }
      if (id === target) {
        highlight(
          sx,
          sy,
          spot.diameter,
          'Pending · #' + (live.block.height + index + 1).toLocaleString(),
          true,
        )
        return
      }
      if (tile) {
        tileOutline = () => {
          trace.visible = true
          trace.rect(sx - tile.w / 2, sy - tile.h / 2, tile.w, tile.h).stroke({ color, width: 1.7 })
        }
        if (seatHover === id && !preview) {
          // Magnify beside the cabin so the pointer still sees the fee cell.
          marker.show(
            BUS_X - 84,
            sy,
            20 / scale,
            0,
            matrix,
            id,
            isFollowed(watch, id, live.seats.rows.get(id)),
          )
        }
        return
      }
      outline(id, sx, sy, spot.diameter, color)
    }
    if (cursor && !preview && worldX < marketExitX && districtState.detail)
      tip(districtState.detail)
    else if (historyHit) showBlockHit(historyHit)
    else if (live && hoverBus >= 0) {
      if (seatHover) markSeat(seatHover, hoverBus)
      if (!showPeek)
        tip(
          blockTooltip(chain, controls.price, {
            live,
            index: hoverBus,
            signal: controls.estimate,
            network,
          }),
        )
    } else if (activeBus !== undefined && (preview || hovered || focus))
      markSeat(selected, activeBus)

    exchange.draw(
      stream.changing,
      time,
      offset,
      H,
      (index) =>
        index === -1 ? movement.leaving : (vehicles.get(index) ?? movement.front + index * PITCH),
      lookupTile,
      matrix,
      (row) =>
        target === row.id
          ? 1
          : fade *
            (houseFilter && shops.slot(row) !== house && !isFollowed(watch, row.id, row)
              ? 0.32
              : 1),
    )
    const transfer = target ? exchange.find(target) : undefined
    if (transfer)
      highlight(
        transfer.x,
        transfer.y,
        transfer.size,
        transfer.to === -1 ? 'Confirmed · #' + live?.block.height : 'Changing position',
      )
    const under =
      cursor && !preview && !controls.linkHot && !hovered
        ? exchange.at(worldX, cursor.y / scale + offset)
        : undefined
    if (live && under) {
      marker.hide()
      const name = stores[shops.slot(under.rider)]?.name
      if (under.to == null)
        tip(
          [name, 'Leaving projection'].filter(Boolean).join(' · ') +
            '\n' +
            under.id.slice(0, 6) +
            '…' +
            under.id.slice(-5),
        )
      else {
        const confirmed = under.to === -1
        const row = confirmed
          ? confirmedMap(live.block.rows, chain === 'eth', mirrored).rows.get(under.id)
          : live.seats.rows.get(under.id)
        if (row)
          tip(
            transactionTooltip(
              chain,
              row,
              live.block.height + under.to + 1,
              confirmed,
              name,
              row.fee,
              false,
              network,
            ),
          )
      }
    }
    const visiblePeople = 3 * POOL + stream.visibleOverflow(offset, H)
    for (let i = 0; i < Math.max(visiblePeople, people.length); i++) {
      let p = people[i]
      const entry =
        live && i < visiblePeople
          ? stream.position(
              i,
              time,
              options.motion,
              departing ? movement.leaving : undefined,
              vehicles,
              shops.exit,
            )
          : null
      if (!entry) {
        if (!p) continue
        if (p.body.visible) p.setId('')
        p.body.visible = false
        continue
      }
      const { rider: r, xy: position } = entry
      if (trim && i >= POOL && i < 2 * POOL && position)
        position.y = movement.leaving + confirmedY(position.y - movement.leaving, trim)
      const flight =
        options.tileCabins && options.motion ? stream.flight(i, time, lookupTile) : undefined
      if (flight && position) {
        position.x = BUS_X + flight.x
        position.y =
          (flight.index === -1
            ? movement.leaving
            : (vehicles.get(flight.index) ?? STOP + flight.index * PITCH)) + flight.y
        const walking = flight.walk < 1
        Object.assign(
          position,
          footsteps(
            walking ? flight.dx : 0,
            walking ? flight.dy : 0,
            flight.distance,
            entry.seed,
            walking,
          ),
        )
        const diameter = 34 * transactionScale(r)
        position.scale = walkingDiameter(diameter, flight.walk) / diameter
      }
      if (!p) p = people[i] = makePerson(i)
      p.setId(r.id)
      const spotlighted = target === r.id
      if (spotlighted && position) lastY = position.y
      if (!position || position.y > offset + H + 32 || position.y < offset - 32) {
        p.body.visible = false
        continue
      }
      const { x, y, frame, flip } = position
      p.body.visible = true
      p.body.alpha = position.alpha * (spotlighted ? 1 : fade)
      p.body.zIndex = y
      if (p.ring) {
        // Reveal the whole walking pose beneath the translucent bank.
        const clarity = smooth(clamp((x - 3) / 125))
        p.body.alpha *= clarity
        p.body.eventMode = clarity < 0.14 ? 'none' : 'static'
        p.ring.alpha = 0.78 * clamp((220 - x) / 86)
        p.ring.visible = p.ring.alpha > 0
        p.ring.y = options.motion ? Math.sin(time * 3 + (entry.seed % 17)) * 1.5 : 0
      }
      p.shade.visible = x < curbX + 12 && !matrix
      const style = live && chain !== 'eth' && !('vsize' in r) ? plainStyle : features.decorate(r)
      const matches = houseFilter && shops.slot(r) === districtState.hover
      const highlighted = highlights?.has(r.id)
      const active = preview ? spotlighted : focus === r.id || hovered === r.id
      const data = r as Rider & { from?: string; to?: string }
      const pinned = watch.includes(r.id)
      const tracked = isFollowed(watch, r.id, data)
      if (
        (i < POOL || i >= 2 * POOL) &&
        districtState &&
        selected === r.id &&
        (districtState.origin >= 0 || doorY !== undefined)
      ) {
        walkingPath = () => {
          trace.visible = true
          drawTrace(trace, x, y, origin, doorY, matrix, focusColor(tracked))
        }
      }
      if (houseFilter && !matches && !active && !tracked && !highlighted) p.body.alpha *= 0.32
      if (p.halo.visible) p.halo.clear()
      p.halo.visible = !!(active || tracked || highlighted || style.ring != null)
      p.border.visible = p.halo.visible
      if (p.border.visible) {
        p.border.texture = sheet.border(r.id, frame)
        p.border.tint =
          tracked || active ? focusColor(tracked) : highlighted ? filterColor : style.ring!
      }
      if (pinned && !spotlighted && position.scale > 0.8) {
        const tip = -24 + (options.motion ? Math.sin(time * 4) * 1.8 : 0)
        p.halo
          .moveTo(-7, tip - 9)
          .lineTo(7, tip - 9)
          .lineTo(0, tip)
          .closePath()
          .fill(followColor)
          .stroke({ width: 1.6, color: 0x543912 })
      }
      p.body.scale.set(transactionScale(r) * (style.scale ?? 1) * position.scale)
      const glyph = sheet.get(1 + stream.textureSlot(i), r.id, frame, matrix)
      const diameter =
        34 +
        9 * (1 - smooth((x - curbX) / (threshold - curbX))) * clamp((position.scale - 0.6) / 0.4)
      // Aisle coordinates describe the soles. Blend back to the street's
      // center-based poses as the character leaves the paving.
      const ground = clamp((marketExitX + 36 - x) / 36)
      p.body.position.set(x, y - (ground * diameter * p.body.scale.y * 27) / 64)
      const blend = flight?.mix ?? 0
      p.tile.visible = blend > 0
      p.person.visible = !blend
      if (blend) p.border.visible = false
      if (flight && blend > 0) {
        p.tile.texture = morphs.get(privacy ? isabella : r.id, matrix, flight)
        const gap = Math.min(0.66, 0.13 * Math.min(flight.w, flight.h))
        p.tile.width = diameter * (1 - blend) + ((flight.w - gap) * blend) / p.body.scale.x
        p.tile.height = diameter * (1 - blend) + ((flight.h - gap) * blend) / p.body.scale.y
        if (p.halo.visible)
          p.halo
            .rect(-p.tile.width / 2, -p.tile.height / 2, p.tile.width, p.tile.height)
            .stroke({ color: p.border.tint, width: 1.5 / p.body.scale.x, alpha: blend })
      }
      p.person.texture = glyph.texture
      p.person.scale.x = (diameter / glyph.texture.width) * (flip ? -1 : 1)
      // Change the stride, never the transaction's fee-driven speed or route.
      applyWalkPose(position, gaits[glyph.gait], diameter, p.person, p.feet)
      for (const { foot } of p.feet) {
        foot.visible = !blend
        foot.tint = glyph.shoe
        if (p.border.visible && !blend)
          p.halo
            .ellipse(foot.x, foot.y, foot.width / 2 + 2.4, foot.height / 2 + 2.4)
            .fill(p.border.tint)
      }
      p.person.tint = matrix ? (entry.seed % 2 ? 0xbaffdf : 0xffffff) : (style.tint ?? 0xffffff)
      p.person.scale.y = Math.abs(p.person.scale.x) * position.stretch
      if (p.border.visible) {
        p.border.scale.copyFrom(p.person.scale)
        p.border.rotation = p.person.rotation
        p.border.y = p.person.y
      }
      if (spotlighted) {
        const label =
          i < POOL || i >= 3 * POOL
            ? 'Pending · Sidewalk'
            : i < 2 * POOL
              ? 'Confirmed · #' + live?.block.height
              : live
                ? 'Pending · #' + (live.block.height + (activeBus ?? 0) + 1).toLocaleString()
                : 'Pending'
        highlight(x, p.body.y + p.person.y * p.body.scale.y, diameter * p.body.scale.y, label)
      }
      if (hovered === r.id && position.alpha > 0.4) {
        const fee =
          live && chain !== 'eth' && !('vsize' in r)
            ? ''
            : ' · ' +
              Number(r.fee.toPrecision(3)) +
              (network
                ? ' ' + (network.feeUnit ?? 'fee/unit')
                : chain === 'eth'
                  ? ' gwei'
                  : chain === 'ltc'
                    ? ' lit/vB'
                    : chain === 'bch'
                      ? ' sat/B'
                      : ' sat/vB')
        const place = stores[shops.slot(r)]?.name
        const route =
          i >= 2 * POOL && i < 3 * POOL
            ? live
              ? 'Pending · #' + (live.block.height + (activeBus ?? 0) + 1).toLocaleString()
              : 'Pending'
            : i >= POOL && i < 2 * POOL
              ? stream.atConfirmation(i)
                ? 'Boarding at confirmation'
                : 'Confirmed in block'
              : chain === 'eth'
                ? 'Pending · ' + waitingLabel(r)
                : (chain === 'btc' || chain === 'bch') && 'vsize' in r
                  ? 'Pending · Outside forecast'
                  : 'Pending · Projection unknown'
        const info = [place, route].filter(Boolean).join(' · ')
        const title =
          (info ? info + '\n' : '') +
          (r.id.length > 15 ? r.id.slice(0, 6) + '…' + r.id.slice(-5) : r.id) +
          fee
        tip(title, x, p.body.y)
      }
      p.tag.visible = !!style.label && position.scale > 0.92
      if (p.tag.visible) p.tag.text = style.label!
      if (x >= marketExitX + 24 && (active || tracked || highlighted || matches))
        p.body.zIndex = camera + H + (active ? 100 : 50)
      p.tag.scale.x = mirrored ? -1 : 1
    }
    if (preview && target) {
      if (!location) preview.marker.radius = 0
      preview.report(
        location || (lastY != null || projection != null ? 'Locating…' : 'Not on live street'),
      )
    }
    visuals.reset()
    if (controls.mods.length || previousMods)
      extensions.update(controls.mods, {
        hideVisual: visuals.hideVisual,
        hideHoverPaths: visuals.hideHoverPaths,
        chain,
        time,
        camera,
        offset,
        origin: scene.x,
        scale,
        canvas: app.canvas,
        matrix,
        damage: skin?.damage,
        hideTransaction(id) {
          if (!id) return
          // Sprite visibility is recomputed from scratch on every frame.
          for (const p of people) {
            if (p?.id === id && p.body.visible) p.body.visible = false
          }
          if (hovered === id) hovered = ''
        },
        capture(target) {
          const node = target.nodes?.[0]
          if (!node || node.destroyed || !node.visible || !node.renderable) return
          const bounds = node.getLocalBounds()
          if (!bounds.width || !bounds.height || bounds.width * bounds.height > 400000) return
          return app.renderer.extract.canvas({ target: node, resolution: 1 }) as HTMLCanvasElement
        },
        targets() {
          const targets: StreetTarget[] = [...parking.targets()]
          shops.fronts.forEach((group, i) => {
            const shop = stores[i]
            if (!shop || group.y > offset + H || group.y + 125 < offset) return
            targets.push({
              key: 'shop:' + shop.id,
              kind: 'shop',
              x: group.x,
              y: group.y + 50 * group.scale.y,
              width: shops.layout.width / shops.layout.columns - 6,
              height: 100 * group.scale.y,
              color: '#' + shop.color.toString(16).padStart(6, '0'),
              nodes: [group],
              element: signs.picture(shop),
            })
          })
          for (const { x, y, node } of shops.scenery())
            targets.push({
              key: 'land:' + x + ':' + y,
              kind: 'scenery',
              x,
              y,
              width: 78,
              height: 78,
              color: '#72a579',
              nodes: [node],
            })
          for (const bus of buses) {
            if (!bus.body.visible || !bus.destination || !live) continue
            const index = bus.destination === 'confirmed' ? -1 : Number(bus.destination.slice(4))
            const height = 286 - (index === -1 ? trim : -extension(chain, live.buses[index]?.load))
            targets.push({
              key: 'block:' + (live.block.height + 1 + index),
              kind: 'block',
              x: bus.body.x,
              y: bus.body.y + height / 2,
              width: 104,
              height,
              color:
                network?.color ??
                (chain === 'btc' ? '#f2a445' : chain === 'bch' ? '#13af83' : '#6e9adc'),
              nodes: [bus.body],
              occupants: index < 0 ? live.block.rows : live.buses[index]?.ids,
              seat: (id: string) =>
                bus.interior.inside.visible
                  ? (bus.interior.tile(id) ?? bus.interior.position(id))
                  : undefined,
            })
          }
          for (const p of people)
            if (p?.body.visible && p.id && p.person.visible) {
              const size = 36 * p.body.scale.y
              targets.push({
                key: 'tx:' + p.id,
                kind: 'transaction',
                x: p.body.x,
                y: p.body.y,
                width: size,
                height: size,
                color: '#ffcb64',
                nodes: [p.body],
              })
            }
          const lamp = host.querySelector<HTMLElement>('.streetSignal')
          if (lamp && !lamp.hidden) {
            const r = lamp.getBoundingClientRect(),
              a = app.canvas.getBoundingClientRect()
            targets.push({
              key: 'signal',
              kind: 'signal',
              x: (r.x + r.width / 2 - a.x - scene.x) / scene.scale.x,
              y: offset + (r.y + r.height / 2 - a.y) / scale,
              width: r.width / scale,
              height: r.height / scale,
              color: '#e8af55',
              element: lamp,
            })
          }
          return targets
        },
        height: H,
        motion: options.motion,
        head: controls.head,
        live,
        mirrored,
      })
    previousMods = controls.mods.length > 0
    if (!visuals.hides('hoverPaths')) {
      seatPath?.()
      walkingPath?.()
    }
    if (!visuals.hides('tileOutlines')) tileOutline?.()
    if (!preview && visuals.hides('tilePortraits')) marker.hide()
    const visibility = visuals.hides('hoverTooltips') ? 'hidden' : ''
    if (peek.style.visibility !== visibility) peek.style.visibility = visibility
    shops.animateDoors()
    morphs.flush()
    sheet.flush()
    if (peek.hidden === showPeek) peek.hidden = !showPeek
    if (!showPeek) hovered = ''
  }
  function dispose() {
    app.canvas.removeEventListener('pointerover', trackPointer)
    app.canvas.removeEventListener('pointermove', trackPointer)
    app.canvas.removeEventListener('pointerleave', clearPointer)
    app.canvas.removeEventListener('pointercancel', clearPointer)
    window.removeEventListener('blur', clearPointer)
    peek.remove()
    signs.destroy()
    signal.destroy()
    if (historyActive) release?.(false)
    parking.clear()
    scrollButton.remove()
    app.canvas.removeEventListener('wheel', wheel)
    app.canvas.removeEventListener('touchstart', touch)
    app.canvas.removeEventListener('touchmove', move)
    for (const bus of buses) bus.interior.destroy()
    link.destroy()
    onRoad(false)
    lane.detach()
    exchange.destroy()
    extensions.dispose()
    scene.destroy({ children: true })
    morphs.destroy()
    sheet.destroy()
  }
  return { chain, network, update, dispose }
}
