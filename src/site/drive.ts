import { painter } from '../arcadeArt'
import { paintShop, type Shop } from '../shopArt'
import { paintPassenger } from '../passengerV3.mjs'
import { venues } from '../venues.mjs'
import { officialOrigin } from '../snapshotCache.mjs'
import { coach, sheet } from './bus'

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

function walker(index: number) {
  const ticket = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  const direction = index % 2 === 0 ? 1 : -1
  const pose = index % 3 === 0 ? (direction > 0 ? 3 : 0) : 6
  const frames = [0, 1, 2].map((step) => {
    const g = sheet(64, 64, 2)
    paintPassenger(g, ticket, pose + step)
    return g.canvas
  })
  return {
    frames,
    direction,
    pose,
    phase: Math.random() * 6,
    offset: Math.random() * 40,
    pace: 1.75 + Math.random() * 0.5,
    size: 70 + Math.random() * 15,
  }
}
function streetscape(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const bus = coach()
  const tree = sheet(100, 104, 2)
  const trunk = painter(tree, 44)
  trunk.rect(46, 44, 8, 60, '#796e63')
  trunk.leaves(50, 44, 43)
  const people = Array.from({ length: 10 }, (_, i) => walker(i))
  const x = 1175,
    h = 650
  const { rect, oval, poly } = painter(ctx, 44)
  let shops: Shop[] = fallback
  // Each lot picks up new rankings only when it passes out of view.
  const lots = new Map<number, HTMLCanvasElement>()
  function draw(seconds: number) {
    const t = seconds * 0.096
    const scale = canvas.height / 992
    const w = canvas.width / scale
    const left = w < 1585 ? 1585 - w : (1585 - w) / 2
    ctx.setTransform(scale, 0, 0, scale, -left * scale, 0)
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
    const pitch = 0.344
    const first = Math.floor(t / pitch)
    for (const n of lots.keys()) if (n < first - 7) lots.delete(n)
    for (let i = first - 7; i <= first + 2; i++) {
      const z = 1.016 + t - i * pitch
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
        rect(111, -112, 11, 109, '#715441')
        leaves(115, -112, 50)
        leaves(138, -83, 30)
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
    for (const p of peopleByDepth(seconds)) {
      const { person, y, xx, step, beat } = p
      ctx.save()
      ctx.translate(xx, y)
      const k = person.size / (64 * p.z)
      ctx.scale(k, k)
      ctx.globalAlpha = Math.max(0, Math.min(1, (900 - xx) / 130))
      oval(1, -1, 20, 3, '#25374938')
      ctx.translate(0, -1.8 * Math.abs(Math.sin(beat)))
      ctx.rotate(0.027 * Math.sin(beat))
      if (person.pose === 6 && person.direction === 1) ctx.scale(-1, 1)
      ctx.drawImage(person.frames[step], -32, -63, 64, 64)
      ctx.restore()
    }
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
  function peopleByDepth(seconds: number) {
    return people
      .map((person, i) => {
        const { offset, phase, pace, direction } = person
        const walk = (s: number) => Math.floor(s / 10) * 8.3 + Math.max(0, (s % 10) - 1.7)
        const travel = walk(seconds + offset) - walk(offset)
        const z = 0.44 + ((0.25 + i * 0.294 + seconds * 0.096 + direction * travel * 0.027) % 2.94)
        const lateral = (direction > 0 ? 825 : 679) + Math.sin(phase + seconds * 0.75) * 12
        const beat = (travel * pace + phase) * Math.PI
        const step =
          (seconds + offset) % 10 < 1.7 ? 0 : [0, 1, 0, 2][Math.floor((beat * 2) / Math.PI) % 4]
        return { person, z, xx: x - lateral / z, y: h + 232 / z, step, beat }
      })
      .sort((a, b) => b.z - a.z)
  }
  return {
    draw,
    update(next: Shop[], initial: boolean) {
      if (initial) lots.clear()
      shops = next
    },
  }
}

export function mountDrive(canvas: HTMLCanvasElement, button: HTMLButtonElement) {
  const scene = streetscape(canvas)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData
  let enabled = !reduced.matches && !saveData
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
    scene.draw(elapsed)
  }
  function tick(now: number) {
    if (now - last >= 32) {
      elapsed += Math.min(now - last, 80) / 1000
      last = now
      scene.draw(elapsed)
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
    button.classList.toggle('playing', enabled)
    button.setAttribute('aria-label', (enabled ? 'Pause' : 'Play') + ' street preview')
    if (enabled && visible && !document.hidden) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  resize()
  canvas.hidden = false
  host.querySelector('img')!.hidden = true
  button.hidden = false
  button.onclick = () => {
    enabled = !enabled
    sync()
  }
  reduced.onchange = () => {
    enabled = !reduced.matches && !saveData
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
