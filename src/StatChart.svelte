<script lang="ts">
  let {
    points,
    label,
    value,
    gap = 12000,
    historyStatus = '',
    mini = false,
  }: {
    points: { at: number; n: number; text: string }[]
    label: string
    value: string
    gap?: number
    historyStatus?: string
    mini?: boolean
  } = $props()
  let focus = $state<number>()
  const selected = $derived(points.find((p) => p.at === focus))
  const active = $derived(selected ?? points.at(-1))
  const low = $derived(Math.min(...points.map((p) => p.n))),
    high = $derived(Math.max(...points.map((p) => p.n)))
  const time = (ms: number) =>
    gap > 12000
      ? new Date(ms).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          ...(gap < 86400000 ? { hour: '2-digit', minute: '2-digit' } : {}),
        })
      : new Date(ms).toLocaleTimeString()
  const x = (at: number) =>
    2 + (296 * (at - points[0].at)) / Math.max(1, points.at(-1)!.at - points[0].at)
  const y = (n: number) => (high === low ? 50 : 94 - (88 * (n - low)) / (high - low))
  const path = $derived(
    points
      .map((p, i) => (i && p.at - points[i - 1].at < gap ? 'L' : 'M') + x(p.at) + ' ' + y(p.n))
      .join(' '),
  )
</script>

{#if mini}
  {#if points.length > 1}
    <svg class="spark" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        d={path}
        stroke="currentColor"
        fill="none"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  {/if}
{:else}
  <div class="chart">
    <div class="summary">
      <strong>{selected?.text ?? value}</strong><span>{selected ? time(selected.at) : label}</span>
    </div>
    <div class="plot">
      <svg
        viewBox="0 0 300 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={label + ' history'}
        onpointerleave={() => (focus = undefined)}
        onpointermove={(e) => {
          if (!points.length) return
          const rect = e.currentTarget.getBoundingClientRect()
          const pos = ((e.clientX - rect.left) * 300) / rect.width
          focus = points.reduce((a, b) =>
            Math.abs(x(a.at) - pos) < Math.abs(x(b.at) - pos) ? a : b,
          ).at
        }}
      >
        {#each [6, 28, 50, 72, 94] as h}<path
            d={'M2 ' + h + 'H298'}
            stroke="var(--rule)"
            vector-effect="non-scaling-stroke"
          />{/each}
        {#if selected}<path
            d={'M' + x(selected.at) + ' 0v100'}
            stroke="var(--muted)"
            stroke-dasharray="3 4"
            vector-effect="non-scaling-stroke"
          />{/if}
        <path
          d={path}
          stroke="var(--link)"
          stroke-width="2.25"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
          fill="none"
        />
      </svg>
      {#if active}<i style:left={x(active.at) / 3 + '%'} style:top={y(active.n) + '%'}></i>{/if}
    </div>
    <div class="times">
      {#if historyStatus}{historyStatus}{:else if points.length > 1}<span>{time(points[0].at)}</span><span>
          {time(points.at(-1)!.at)}
        </span>
      {:else}{active ? 'Collecting live samples…' : 'Waiting for data…'}{/if}
    </div>
  </div>
{/if}

<style>
  .spark {
    position: absolute;
    inset: 15% 0 5%;
    width: 100%;
    height: 80%;
    z-index: -1;
    pointer-events: none;
    color: var(--link);
    opacity: 0.32;
  }
  .chart {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: 6px;
    height: 100%;
    font-size: 12px;
    line-height: 1.2;
  }
  .summary,
  .times {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  strong {
    font-size: clamp(18px, 6cqw, 26px);
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .summary span {
    text-align: right;
  }
  .plot {
    position: relative;
    min-height: 0;
  }
  .plot svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: crosshair;
  }
  i {
    position: absolute;
    width: 8px;
    height: 8px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: var(--link);
    pointer-events: none;
  }
</style>
