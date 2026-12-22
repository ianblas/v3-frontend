<script lang="ts">
  import { focusColor, followColor, isFollowed } from './highlights.mjs'
  import { getContext } from 'svelte'
  import RiderSprite from './RiderSprite.svelte'
  import type { Chain } from './features'
  import { type Transaction, short, unit, rate } from './live'
  import { describe, registry } from './contracts'
  import { venues, doorway } from './venues.mjs'
  import { busMap, hitCell, zoomAt, ASPECT, mapPalette } from './busMap.mjs'
  let {
    view = $bindable(),
    chain,
    network,
    ids,
    matches,
    rows,
    trace,
    inspect,
    price,
    watch,
    missing,
    confirmed = false,
    measured = false,
    load,
  }: {
    view: { x: number; y: number; z: number }
    network?: import('./mods/types').Network
    chain: Chain
    ids: string[]
    matches: string[]
    rows: Map<string, Transaction>
    trace: (id: string) => void
    inspect: (id: string) => void
    price: (r: Transaction) => number
    watch: string[]
    missing?: Set<string>
    confirmed?: boolean
    measured?: boolean
    load: number
  } = $props()
  const style = getContext<{ theme: string }>('street-style')
  const eth = $derived(chain === 'eth')
  const colors = $derived(mapPalette(eth, style.theme === 'Matrix').colors)
  const ramp = $derived(mapPalette(eth, style.theme === 'Matrix').ramp)
  const order = $derived(confirmed ? 'Block order' : 'Highest fee rate first')
  const cells: Cell[] = $derived(
    busMap(ids, rows, eth, price, measured, confirmed ? 'block' : 'fee'),
  )
  const match = $derived(matches.length === ids.length ? null : new Set(matches))
  type Cell = {
    index: number
    id: string
    x: number
    y: number
    w: number
    h: number
    size: number
    rate: number
    level: number
  }
  type Point = { x: number; y: number }
  let current = $state.raw<Cell>()

  let width = $state(0)
  const selected = $derived(
    (current && (!match || match.has(current.id))
      ? cells.find((c) => c.id === current?.id)
      : null) ?? cells.find((c) => !match || match.has(c.id)),
  )
  const tx = $derived(selected && rows.get(selected.id))
  const selectedColor = $derived(focusColor(selected && isFollowed(watch, selected.id, tx)))
  function name(r: Transaction) {
    if (network)
      return network.shops?.find((s) => s.id === r.activity)?.name ?? network.name + ' transaction'
    if (eth) return describe(r, $registry)
    if (confirmed && r.id === ids[0]) return 'Coinbase transaction'
    return (
      venues[chain][doorway(chain, r)]?.name ??
      (chain === 'ltc'
        ? 'Litecoin transaction'
        : chain === 'bch'
          ? 'Bitcoin Cash transaction'
          : 'Bitcoin transaction')
    )
  }
  const size = (c: Cell) =>
    c.size.toLocaleString('en-US') +
    (network ? ' ' + (network.sizeUnit ?? 'units') : eth ? ' gas' : chain === 'bch' ? ' B' : ' vB')
  function point(cell?: Cell) {
    current = cell
    trace(cell?.id ?? '')
  }
  // One canvas for the complete roster. Hover moves a separate outline.
  function paint(canvas: HTMLCanvasElement) {
    if (!width) return
    const h = width / ASPECT
    const dpr = Math.min(2, devicePixelRatio)
    const wpx = Math.round(width * dpr),
      hpx = Math.round(h * dpr)
    if (canvas.width !== wpx || canvas.height !== hpx) {
      canvas.width = wpx
      canvas.height = hpx
    }
    const g = canvas.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, width, h)
    const following = new Set(watch)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const c of cells) {
      const x = width * (view.x + view.z * c.x),
        y = h * (view.y + view.z * c.y),
        w = width * view.z * c.w,
        b = h * view.z * c.h
      if (x >= width || y >= h || x + w < 0 || y + b < 0) continue
      const min = Math.min(w, b),
        gap = Math.min(1.8, min * 0.13)
      g.globalAlpha = match && !match.has(c.id) ? 0.18 : 1
      g.fillStyle = ramp[Math.round(c.level * 127)]
      g.fillRect(x + gap / 2, y + gap / 2, w - gap, b - gap)
      if (following.has(c.id)) {
        g.strokeStyle = followColor
        g.lineWidth = 2
        g.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, b - 2))
      }
      if (min > 32) {
        const fs = Math.min(14, Math.max(10, min * 0.19))
        g.font = 'bold ' + fs + 'px system-ui'
        g.fillStyle = c.level < 0.52 ? '#fff' : '#071828'
        const fee = String(+c.rate.toPrecision(3))
        const large = w > 77 && b > 42
        if (w >= g.measureText(fee).width + 4)
          g.fillText(fee, x + w / 2, y + b / 2 - (large ? 8 : 0))
        if (large) {
          g.font = '600 11px system-ui'
          g.fillText(size(c), x + w / 2, y + b / 2 + 9, w - 6)
        }
      }
    }
  }
  function zoom(z: number, x = 0.5, y = 0.5) {
    view = zoomAt(view, z, x, y)
  }
  function local(e: MouseEvent): Point {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  function tile(p: Point): Cell | undefined {
    const cell = hitCell(cells, (p.x - view.x) / view.z, (p.y - view.y) / view.z)
    return cell && (!match || match.has(cell.id)) ? cell : undefined
  }
  let gesture: { start: Point; last: Point; dragged: boolean; id?: string } | undefined
  function down(e: PointerEvent) {
    if (e.button !== 0) return
    const start = local(e)
    gesture = { start, last: start, dragged: false, id: tile(start)?.id }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    point(tile(start))
  }
  function move(e: PointerEvent) {
    const p = local(e)
    if (!gesture) {
      point(tile(p))
      return
    }
    if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) * width > 4) gesture.dragged = true
    if (gesture.dragged) {
      const bounds = (v: number) => Math.max(1 - view.z, Math.min(0, v))
      view.x = bounds(view.x + p.x - gesture.last.x)
      view.y = bounds(view.y + p.y - gesture.last.y)
      gesture.last = p
    }
  }
  function up(e: PointerEvent) {
    if (gesture && !gesture.dragged && gesture.id) inspect(gesture.id)
    gesture = undefined
    trace('')
  }
  function step(dir: number, preview = false) {
    const visible = match ? cells.filter((c) => match.has(c.id)) : cells
    if (!visible.length) return
    const i = visible.findIndex((c) => c.id === selected?.id)
    current = visible[(i + dir + visible.length) % visible.length]
    trace(preview ? current.id : '')
    zoom(1)
  }
  function keys(e: KeyboardEvent) {
    if (e.key === 'Enter' && selected) {
      inspect(selected.id)
      return
    }
    const dir = ['ArrowRight', 'ArrowDown'].includes(e.key)
      ? 1
      : ['ArrowLeft', 'ArrowUp'].includes(e.key)
        ? -1
        : 0
    if (!dir) return
    e.preventDefault()
    step(dir, true)
  }
  $effect(() => () => trace(''))
</script>

{#if ids.length}
  <div class="legend">
    <span>
      Area · {eth
        ? measured
          ? 'Gas used'
          : confirmed
            ? 'Gas limit'
            : 'Estimated gas'
        : network
          ? (network.sizeUnit ?? 'units')
          : 'Virtual size'}<small>
        Fee rank <i style:background={'linear-gradient(90deg,' + colors.join(',') + ')'}></i>
        {network ? (network.feeUnit ?? 'fee/unit') : unit(chain)} ↑
      </small>
    </span>
    <div>
      <button aria-label="Zoom out" disabled={view.z <= 1} onclick={() => zoom(view.z / 1.65)}>
        −
      </button>
      <button aria-label="Fit all transactions" onclick={() => zoom(1)}>
        {Math.round(view.z * 100)}%
      </button>
      <button aria-label="Zoom in" disabled={view.z >= 32} onclick={() => zoom(view.z * 1.65)}>
        +
      </button>
    </div>
  </div>
  <div class="floor" style:--ratio={ASPECT} bind:clientWidth={width}>
    <canvas
      tabindex="0"
      aria-label={'Transaction map, ' +
        cells.length +
        ' transactions. ' +
        order +
        '. Use arrows to select and Enter to inspect.'}
      data-count={cells.length}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={() => {
        gesture = undefined
        trace('')
      }}
      onpointerleave={() => trace('')}
      onblur={() => trace('')}
      onkeydown={keys}
      onwheel={(e) => {
        e.preventDefault()
        const p = local(e)
        zoom(view.z * (e.deltaY > 0 ? 0.8 : 1.25), p.x, p.y)
      }}
      {@attach paint}
    ></canvas>
    {#if selected}
      <span
        class="outline"
        style:--focus={selectedColor}
        style:left={(view.x + selected.x * view.z) * 100 + '%'}
        style:top={(view.y + selected.y * view.z) * 100 + '%'}
        style:width={selected.w * view.z * 100 + '%'}
        style:height={selected.h * view.z * 100 + '%'}
      ></span>
    {/if}
  </div>
  {#if tx && selected}
    <div class="sequence">
      <span>{order}</span>
      <button
        aria-label="Previous transaction"
        disabled={matches.length < 2}
        onclick={() => step(-1)}
      >
        ‹
      </button>
      <strong aria-live="polite">
        {(selected.index + 1).toLocaleString()} of {cells.length.toLocaleString()}
      </strong>
      <button aria-label="Next transaction" disabled={matches.length < 2} onclick={() => step(1)}>
        ›
      </button>
    </div>
    <button class="manifest" style:--focus={selectedColor} onclick={() => inspect(tx!.id)}>
      <span class="large"><RiderSprite id={tx.id} /></span>
      <span class="detail"><b>{name(tx)}</b><small>{short(tx.id)}</small></span>
      <span class="cost">
        {rate(price(tx))}
        {network ? (network.feeUnit ?? 'fee/unit') : unit(chain)}<small>{size(selected)}</small>
      </span>
    </button>
    <div class="hint">
      {match ? matches.length.toLocaleString() + ' matches · ' : ''}{missing
        ? missing.has(tx.id)
          ? 'Not in next block'
          : 'Confirmed in next block'
        : 'Hover to trace · Select to inspect · Drag when zoomed'}
    </div>
  {:else}<p>No matching transactions</p>{/if}
{:else}
  <div class="capacity">
    <strong>{Math.round(load * 100)}% estimated load</strong>
    <div>
      {#each Array(20) as _, i}<i class={{ filled: i < Math.round(load * 20) }}></i>{/each}
    </div>
    <span>This feed estimates capacity without identifying transactions.</span>
  </div>
{/if}

<style>
  .sequence {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    margin-top: 9px;
  }
  .sequence span {
    color: var(--muted);
    margin-right: auto;
  }
  .sequence button {
    padding: 0;
    font-size: 19px;
    width: 26px;
    height: 26px;
    line-height: 1;
  }
  .sequence strong {
    font-weight: 550;
  }
  .legend,
  .legend > div,
  .manifest {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .legend {
    flex-wrap: wrap;
    font-weight: 600;
    font-size: 12px;
    margin: 0 0 8px;
  }
  .legend button {
    padding: 4px 7px;
    font-size: 13px;
    min-height: 30px;
    background: var(--subtle);
  }
  .legend small {
    margin-top: 1px;
    font-weight: 500;
  }
  .legend i {
    display: inline-block;
    width: 45px;
    height: 7px;
    border-radius: 3px;
    margin: 0 4px;
  }
  button:disabled {
    opacity: 0.45;
  }
  .floor {
    width: min(100%, max(240px, (100cqh - 331px) * var(--ratio)));
    margin-inline: auto;
    aspect-ratio: var(--ratio);
    overflow: hidden;
    position: relative;
    background: #0a1120;
    outline: 3px solid var(--edge);
    border-radius: 4px;
  }
  canvas {
    position: absolute;
    width: 100%;
    height: 100%;
    inset: 0;
    touch-action: none;
    cursor: crosshair;
  }
  .outline {
    position: absolute;
    pointer-events: none;
    box-shadow:
      0 0 0 2px var(--focus),
      0 0 0 4px #0c2736;
    z-index: 1;
  }
  .large {
    width: 44px;
    height: 44px;
    flex: none;
  }
  button.manifest {
    width: 100%;
    background: var(--subtle);
    border-radius: 11px;
    border: 1px solid var(--edge);
    padding: 4px 8px;
    text-align: left;
    font-size: 13px;
    margin: 10px 0 4px;
  }
  button.manifest:hover {
    filter: none;
    border-color: var(--focus);
  }
  .detail {
    flex: 1;
    min-width: 0;
  }
  .detail b,
  small {
    display: block;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }
  small,
  p,
  .hint {
    color: var(--muted);
    font-size: 12px;
    margin-top: 4px;
    line-height: 1.4;
  }
  .hint {
    margin: 6px 0 10px;
  }
  .cost {
    text-align: right;
    color: var(--primary);
    font-size: 12px;
  }
  .capacity {
    display: grid;
    gap: 1.5em;
    padding: 10%;
    text-align: center;
    background: var(--subtle);
    border-radius: 10px;
    margin-bottom: 12px;
  }
  .capacity div {
    display: flex;
    gap: 2px;
  }
  .capacity i {
    flex: 1;
    height: 10px;
    background: var(--rule);
    border-radius: 2px;
  }
  .capacity .filled {
    background: #fcaf4b;
  }
</style>
