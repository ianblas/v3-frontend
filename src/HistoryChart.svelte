<script lang="ts">
  import { historySeries, type Point } from './processor'
  import type { Chain } from './features'
  import StatChart from './StatChart.svelte'
  let {
    chain,
    metric,
    label,
    value,
    points,
    stored,
  }: {
    chain: Chain
    metric: string
    label: string
    value: string
    points: Point[]
    stored: boolean
  } = $props()
  let range = $state('15m')
  let readings = $state.raw<Point[]>([])
  let historyStatus = $state('')
  const spans: Record<string, number> = {
    '15m': 900,
    '1h': 3600,
    '24h': 86400,
    '7d': 604800,
    '30d': 2592000,
    '1y': 31536000,
  }
  const metricId = $derived(metric)
  const canRead = $derived(stored)
  $effect(() => {
    const span = range,
      id = metricId,
      c = chain
    readings = []
    historyStatus = ''
    if (span === '15m' || !canRead) return
    const stop = new AbortController()
    async function refresh() {
      try {
        const series = await historySeries(c, span, stop.signal)
        if (stop.signal.aborted) return
        readings = series[id] ?? []
        historyStatus = readings.length ? '' : 'No saved readings'
      } catch {
        if (!stop.signal.aborted) historyStatus = 'History unavailable'
      }
    }
    historyStatus = 'Loading…'
    void refresh()
    const timer = setInterval(refresh, 60000)
    return () => {
      stop.abort()
      clearInterval(timer)
    }
  })
  const shown = $derived(
    !stored || range === '15m'
      ? points
      : [...readings, ...points.filter((p) => p.at > (readings.at(-1)?.at ?? 0))],
  )
</script>

<div class="history">
  {#if stored}
    <div class="ranges">
      {#each Object.keys(spans) as span}<button
          aria-pressed={range === span}
          onclick={() => (range = span)}
        >
          {span}
        </button>{/each}
    </div>
  {/if}
  <div class="graph">
    <StatChart
      {label}
      {value}
      points={shown}
      gap={Math.max(12000, (spans[range] * 1000) / 100)}
      {historyStatus}
    />
  </div>
</div>

<style>
  .history {
    display: flex;
    flex-direction: column;
    gap: 6px;
    height: 100%;
  }
  .graph {
    flex: 1;
    min-height: 0;
  }
  .ranges {
    display: flex;
    justify-content: space-between;
    gap: 3px;
  }
  button {
    flex: 1;
    padding: 4px 2px;
    font-size: 11px;
    color: var(--muted);
    border-radius: 5px;
    background: transparent;
  }
  button[aria-pressed='true'],
  button:hover {
    color: var(--link);
    background: var(--selected);
  }
</style>
