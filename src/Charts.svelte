<script lang="ts">
  import type { Chain } from './features'
  import { type Block, unit, rate } from './live'
  import { cache } from './RecentBlocks.svelte'
  import { linkedBlocks } from './recentBlocks.mjs'
  import { median } from './networkStats.mjs'
  let {
    chain,
    recent,
    samples,
    feed,
    open,
  }: {
    chain: Chain
    recent: Block[]
    samples: { minute: number; count: number }[]
    feed: string
    open: (block: Block) => void
  } = $props()
  const blocks = $derived<Block[]>(linkedBlocks(recent, cache[chain], 12).reverse())
  let metric = $state('Transactions')
  let focus = $state('')
  const eth = $derived(chain === 'eth')
  const values = $derived(
    blocks.map((b) => {
      if (metric === 'Transactions') return b.rows.length
      if (metric === 'Capacity') return b.limit ? (b.used / b.limit) * 100 : null
      if (eth) return b.baseFee ?? null
      return median(
        b.rows
          .slice(1)
          .map((r) => r.fee)
          .filter(Number.isFinite),
      )
    }),
  )
  const high = $derived(Math.max(0, ...values.map((v) => v ?? 0)))
  const index = $derived(
    focus && blocks.some((b) => b.id === focus)
      ? blocks.findIndex((b) => b.id === focus)
      : blocks.length - 1,
  )
  function format(v: number | null) {
    if (v == null) return '—'
    if (metric === 'Transactions') return v.toLocaleString() + ' tx'
    return metric === 'Capacity' ? v.toFixed(1) + '%' : rate(v) + ' ' + unit(chain)
  }
  const time = (ms: number) =>
    new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  let span = $state(60)
  let selected = $state<number>()
  const points = $derived(samples.filter((p) => p.minute > (samples.at(-1)?.minute ?? 0) - span))
  const min = $derived(Math.min(...points.map((p) => p.count)))
  const max = $derived(Math.max(...points.map((p) => p.count)))
  const last = $derived(points.at(-1))
  const active = $derived(points.find((p) => p.minute === selected) ?? last)
  const x = (m: number) =>
    3 + 294 * (1 - ((last?.minute ?? m) - m) / Math.max(1, (last?.minute ?? m) - points[0].minute))
  const y = (v: number) => (max === min ? 44 : 81 - (74 * (v - min)) / (max - min))
  const path = $derived(
    points
      .map(
        (p, i) =>
          (points[i - 1]?.minute === p.minute - 1 ? 'L' : 'M') + x(p.minute) + ' ' + y(p.count),
      )
      .join(' '),
  )
  function select(e: PointerEvent) {
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
    const pos = ((e.clientX - rect.left) / rect.width) * 300
    selected = points.reduce((a, b) =>
      Math.abs(x(a.minute) - pos) < Math.abs(x(b.minute) - pos) ? a : b,
    ).minute
  }
</script>

<section class="surfaceSheet">
  <h3 class="sectionTitle">Block history <small>{blocks.length} linked blocks</small></h3>
  <div class="controlTabs">
    {#each ['Transactions', 'Capacity', eth ? 'Base fee' : 'Median fee'] as label}
      <button aria-pressed={metric === label} onclick={() => (metric = label)}>{label}</button>
    {/each}
  </div>
  {#if blocks[index]}
    <div class="reading">
      <strong>{format(values[index])}</strong><span>
        #{blocks[index].height.toLocaleString()} · {time(blocks[index].timestamp * 1000)}
      </span>
    </div>
    <div class="bars">
      {#each blocks as b, i (b.id)}
        <button
          class={{ active: i === index }}
          aria-label={'Open block ' + b.height + ' · ' + format(values[i])}
          onpointerenter={() => (focus = b.id)}
          onpointerleave={() => (focus = '')}
          onfocus={() => (focus = b.id)}
          onblur={() => (focus = '')}
          onclick={() => open(b)}
        >
          <span
            style:height={(values[i] == null
              ? 0
              : Math.max(2, high ? (100 * values[i]!) / high : 0)) + '%'}
          ></span>
        </button>
      {/each}
    </div>
    <div class="labels">
      <span>#{blocks[0].height.toLocaleString()}</span><span>Select a bar to inspect</span><span>
        Latest
      </span>
    </div>
  {/if}
</section>
<section class="surfaceSheet">
  <h3 class="sectionTitle">Pending transactions <small>Local history</small></h3>
  <div class="controlTabs">
    {#each [60, 360, 1440] as mins}
      <button
        aria-pressed={span === mins}
        onclick={() => {
          span = mins
          selected = undefined
        }}
      >
        {mins / 60}h
      </button>
    {/each}
  </div>
  {#if active && last}
    <div class="reading">
      <strong>{active.count.toLocaleString()} tx</strong><span>{time(active.minute * 60000)}</span>
    </div>
    {#if points.length > 1}
      <svg
        viewBox="0 0 300 88"
        preserveAspectRatio="none"
        role="img"
        aria-label={'Pending transactions, low ' + min + ', high ' + max}
        onpointermove={select}
        onpointerleave={() => (selected = undefined)}
      >
        <path d={path} fill="none" stroke="var(--primary)" stroke-width="2" />
        {#each points as p, i}
          {#if points[i - 1]?.minute !== p.minute - 1}<circle
              cx={x(p.minute)}
              cy={y(p.count)}
              r="1.6"
              fill="var(--primary)"
            />{/if}
        {/each}
        <circle cx={x(active.minute)} cy={y(active.count)} r="3" fill="var(--ink)" />
      </svg>
      <div class="labels">
        <span>{time(points[0].minute * 60000)}</span>
        <span>{min.toLocaleString()} – {max.toLocaleString()} tx</span>
        <span>{time(last.minute * 60000)}</span>
      </div>
    {:else}<p>Recording the first minute of history…</p>{/if}
    <p>
      {feed} · One sample per minute while this street is open. Gaps indicate missing observations.
    </p>
  {:else}<p>Waiting for pending data.</p>{/if}
</section>

<style>
  section {
    padding: 12px;
  }
  .reading,
  .labels {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    flex-wrap: wrap;
  }
  .reading,
  .labels,
  p {
    font-size: 12px;
    color: var(--muted);
  }
  strong {
    font-size: 18px;
    color: var(--ink);
    font-weight: 600;
  }
  .bars,
  svg {
    display: flex;
    width: 100%;
    height: 102px;
    margin: 10px 0 6px;
    border-bottom: 1px solid var(--edge);
    background: repeating-linear-gradient(to top, transparent 0 24px, var(--rule) 24px 25px);
  }
  .bars button {
    display: flex;
    flex: 1;
    justify-content: center;
    align-items: end;
    padding: 0;
    background: transparent;
    border: 0;
  }
  .bars button span {
    width: 78%;
    max-width: 36px;
    background: var(--link);
    opacity: 0.67;
    border-radius: 3px 3px 0 0;
  }
  .bars button.active span {
    background: var(--primary);
    opacity: 1;
  }
  .controlTabs button {
    font-size: 12px;
    padding: 6px 8px;
  }
  p {
    margin: 8px 0 0;
    line-height: 1.5;
  }
</style>
