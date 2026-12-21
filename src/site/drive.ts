import { painter } from '../arcadeArt'
import { paintShop, type Shop } from '../shopArt'
import { identity } from '../crowd.mjs'
import { applyWalkPose } from '../walkPose.mjs'
import { route, sidewalkPose } from './sidewalk.mjs'
import { paintPassenger, gaits, traits } from '../passengerV3.mjs'
import { venues } from '../venues.mjs'
import { officialOrigin } from '../snapshotCache.mjs'
import { coach, randomTicket, sheet } from './bus'

const fallback = [
  venues.eth[1],
  venues.btc[2],
  venues.eth[0],
  venues.btc[0],
  venues.eth[2],
  venues.btc[1],
]
async function popular() {
  const res = await fetch('/snapshot/street', {
    credentials: 'omit',
    signal: AbortSignal.timeout(7500),
  })
  if (!res.ok) throw Error('Street unavailable')
  const data = await res.json()
  const list: Shop[] = []
  for (let i = 0; i < 3; i++)
    for (const chain of ['eth', 'btc']) {
      const item = data[chain]?.[i]
      if (
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.icon === 'string' &&
        Number.isInteger(item.color)
      )
        list.push(item)
    }
  return list.length > 1 ? list : fallback
}
function storefront(s: Shop) {
  const { canvas } = paintShop(s, 'Default', false, 0)
  const g = canvas.getContext('2d')!
  g.setTransform(3, 0, 0, 3, 0, 0)
  const { rect } = painter(g, 0)
  rect(45, 71, 22, 18, '#28394a')
  for (const x of [46, 57]) {
    rect(x, 72, 9, 9, '#8fc5dd')
    rect(x + 3, 82, 1.4, 3, '#ffd370')
  }
  rect(2, 89, 100, 2, '#3a4452')
  if (['tether', 'uniswap', 'usdc'].includes(s.id)) {
    const mark = new Image()
    mark.onload = () => {
      g.fillStyle = '#' + s.color.toString(16).padStart(6, '0')
      g.beginPath()
      g.arc(16, 42, 8, 0, Math.PI * 2)
      g.fill()
      g.drawImage(mark, 9, 35, 14, 14)
    }
    mark.src = '/art/' + s.id + '.png'
  }
  return canvas
}

function walker(side: number, index: number) {
  const ticket = randomTicket()
  const path = route(side, index, identity(ticket))
  const look = traits(ticket)
  const { frame } = sidewalkPose(path, 0, false).pose
  // Like walkingSheet in the visualizer, cache just the facing direction
  // without shoes. The two feet and the body move continuously.
  const sprite = sheet(64, 64, 1.5)
  const shoe = paintPassenger(sprite, ticket, frame, false, false, look)
  return {
    path,
    sprite: sprite.canvas,
    shoe: '#' + shoe.toString(16).padStart(6, '0'),
    gait: gaits[look.gait],
    size: 70 + Math.random() * 15,
    body: { y: 0, rotation: 0 },
    feet: [-1, 1].map((sign) => ({
      sign,
      foot: { width: 0, height: 0, x: 0, y: 0, rotation: 0 },
    })),
  }
}
function streetscape(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const bus = coach()
  const tree = sheet(100, 104, 2)
  const trunk = painter(tree, 44)
  trunk.rect(46, 44, 8, 60, '#796e63')
  trunk.leaves(50, 44, 43)
  const people = [
    ...Array.from({ length: 10 }, (_, i) => walker(-1, i)),
    ...Array.from({ length: 7 }, (_, i) => walker(1, i)),
  ]
  const x = 1118,
    h = 650
  const { rect, oval, poly } = painter(ctx, 44)
  let shops: Shop[] = fallback
  // Each lot picks up new rankings only when it passes out of view.
  const lots = new Map<number, HTMLCanvasElement>()
  function draw(seconds: number, motion: boolean) {
    const t = seconds * 0.096
    const scale = canvas.height / 880
    const w = canvas.width / scale
    const left = w < 1585 ? 1585 - w : (1585 - w) / 2
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -64 * scale)
    ctx.clearRect(left, 0, w, 992)
    // Distant silhouettes move more slowly than the block in front of them.
    const start = Math.floor((left - t * 22) / 115)
    for (let i = start; i < start + w / 115 + 3; i++) {
      const xx = i * 115 + t * 22
      const y = 615 + Math.sin(i * 3.42) * 29
      rect(xx, y, 117, 178, '#aed6ea')
      if (i % 3) rect(xx + 20, y - 10, 38, 12, '#aed6ea')
      for (let k = 0; k < 3; k++) rect(xx + 15 + 31 * k, y + 15, 17, 25, '#c1e2f2')
    }
    // A quieter second row of foliage behind the shop roofs.
    ctx.save()
    ctx.globalAlpha = 0.42
    for (let n = 0; n < 8; n++) {
      const z = 0.76 + ((n * 0.39 + t * 0.55) % 3.12)
      const tx = x - 1240 / z
      ctx.drawImage(tree.canvas, tx - 50 / z, 685 - 75 / z, 100 / z, 104 / z)
    }
    ctx.restore()
    rect(left, h + 30, w, 350, '#c2cfd6')
    poly('#444e5b', x, h, x + 820, 992, x - 820, 992)
    for (const side of [-1, 1]) {
      const edge = x + side * 820
      poly('#939faa', x, h, edge, 992, edge + side * 38, 992)
      for (let i = 0; i < 18; i++) {
        const z = 0.64 + (t % 0.16) + 0.16 * i
        const y = h + 235 / z
        if (y < h + 30) continue
        rect(
          side === 1 ? x + 600 / z : left,
          y,
          side === 1 ? w : x - 600 / z - left,
          1.3 / z,
          '#afbdc9',
        )
      }
    }
    // The foot of every flat cutout is anchored to the same ground plane.
    // Only position and uniform scale change, never the slope of a facade.
    // Geometric spacing keeps the gap proportional to each shop as it recedes.
    const progress = seconds / 3
    const first = Math.floor(progress)
    for (const n of lots.keys()) if (n < first - 7) lots.delete(n)
    for (let i = first - 7; i <= first + 4; i++) {
      const z = 1.25 ** (progress - i)
      if (z > 2.61 || z < 0.49) continue
      const cx = x - 1040 / z
      if (cx + 178 / z < left) continue
      let art = lots.get(i)
      if (!art) {
        art = storefront(shops[((-i % shops.length) + shops.length) % shops.length])
        lots.set(i, art)
      }
      ctx.save()
      ctx.globalAlpha = Math.min(1, Math.max(0, (2.61 - z) * 1.45))
      ctx.translate(cx, h + 207 / z)
      ctx.scale(1 / z, 1 / z)
      const { leaves } = painter(ctx, 44 + i)
      if (i % 3 === 0 && z < 1.52) {
        ctx.save()
        ctx.globalAlpha *= Math.min(1, (1.52 - z) * 6)
        rect(109, -194, 9, 187, '#715441')
        leaves(113, -194, 35)
        leaves(88, -182, 21)
        ctx.restore()
      }
      rect(-108, -3, 220, 10, '#47556942')
      ctx.drawImage(art, -112, -182, 224, 200)
      if (i % 2 === 0) {
        leaves(-95, -25, 17)
        leaves(-78, -20, 13)
        rect(-113, -16, 51, 16, '#8b989f', 3)
        rect(-115, -17, 55, 5, '#e1e6df', 2)
      }
      ctx.restore()
    }
    const diameter = 43
    const walkers = people
      .map((person) => ({
        person,
        ...sidewalkPose(person.path, seconds, motion),
      }))
      .sort((a, b) => b.z - a.z)
    for (const { person, x: dx, y, z, pose, alpha } of walkers) {
      const size = person.size / z
      const xx = x + dx
      if (xx + size / 2 < left || xx - size / 2 > left + w || h + y - size > 944) continue
      const { body, feet } = person
      applyWalkPose(pose, person.gait, diameter, body, feet)
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(xx, h + y)
      ctx.scale(size / diameter, size / diameter)
      ctx.translate(0, (-diameter * 27) / 64)
      oval(3, 18, (25 * 17) / 36, (7 * 8) / 18, '#3520173b')
      for (const { foot } of feet)
        oval(
          foot.x,
          foot.y,
          (foot.width * 17) / 36,
          (foot.height * 8) / 18,
          person.shoe,
          foot.rotation,
        )
      ctx.translate(0, body.y)
      ctx.rotate(body.rotation)
      ctx.scale(pose.flip ? -1 : 1, pose.stretch)
      ctx.drawImage(person.sprite, -diameter / 2, -diameter / 2, diameter, diameter)
      ctx.restore()
    }
    // Recede toward the vanishing point with the wheels, body and shadow together.
    ctx.translate(x, h)
    ctx.scale(0.53, 0.53)
    ctx.translate(-x, -h)
    oval(x, 916, 335, 24, '#293442')
    for (const wheel of [x - 212, x + 212]) {
      rect(wheel - 61, 766, 122, 154, '#1d2334', 30)
      rect(wheel - 56, 807, 99, 108, '#303747', 22)
      for (const groove of [-28, 9]) rect(wheel + groove, 807, 4, 107, '#252c3b')
    }
    ctx.translate(x, 833 + Math.sin(seconds * 4.1) * 2 + Math.sin(seconds * 6.9))
    ctx.rotate(Math.sin(seconds * 2.9) * 0.002)
    ctx.drawImage(bus, -350, -784, 700, 800)
  }
  return {
    draw,
    update(next: Shop[], initial: boolean) {
      if (initial) lots.clear()
      shops = next
    },
  }
}

export function mountDrive(canvas: HTMLCanvasElement) {
  const scene = streetscape(canvas)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData
  let visible = false,
    frame = 0,
    elapsed = 0,
    last = 0,
    refreshAt = 0
  const host = canvas.parentElement!
  function resize() {
    const density = Math.min(devicePixelRatio, 2, 2280 / host.clientWidth)
    canvas.width = Math.round(host.clientWidth * density)
    canvas.height = Math.round(host.clientHeight * density)
    scene.draw(elapsed, !reduced.matches && !saveData)
  }
  function tick(now: number) {
    if (now - last >= 1000 / 60 - 1) {
      elapsed += Math.min(now - last, 80) / 1000
      last = now
      scene.draw(elapsed, true)
      if (now >= refreshAt && officialOrigin(location.origin)) {
        refreshAt = now + 300000
        void popular()
          .then((next) => scene.update(next, elapsed < 2))
          .catch(() => {})
      }
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (!reduced.matches && !saveData && visible && !document.hidden) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  resize()
  canvas.hidden = false
  host.querySelector('img')!.hidden = true
  reduced.onchange = () => {
    scene.draw(elapsed, !reduced.matches && !saveData)
    sync()
  }
  document.addEventListener('visibilitychange', sync)
  new ResizeObserver(resize).observe(host)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(host)
  sync()
}
