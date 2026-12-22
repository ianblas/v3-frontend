<script lang="ts">
  import { clock } from './clock.mjs'
  import Readings from './Readings.svelte'
  import DataToggle from './DataToggle.svelte'
  import { relayBase } from './relayBase.mjs'
  import { modStats } from './mods/stats.mjs'
  import { onMount, tick } from 'svelte'
  import type { Block } from './live'
  import type { Pool } from './mempool'
  import DataTransactions from './DataTransactions.svelte'
  import { historySeries } from './processor'
  import HistoryChart from './HistoryChart.svelte'
  import StatChart from './StatChart.svelte'
  import Charts from './Charts.svelte'
  import {
    transferLabel,
    poolHistory,
    pins,
    median,
    observedStats,
    seedThroughput,
    pendingRate,
  } from './networkStats.mjs'
  import { nextBase } from './projections.mjs'
  import RecentBlocks, { cache } from './RecentBlocks.svelte'
  import type { Chain } from './features'
  import { quotes, type Quote } from './quotes'
  import { blockAge } from './recentBlocks.mjs'
  import { rate, unit } from './live'
  let {
    chain,
    name,
    block,
    pool,
    inspect = () => {},
    recent,
    explore,
    backlog,
    streetCount,
    marketSupported,
    processorHistory = true,
    monero,
    estimated,
    register = () => () => {},
    inlinePage,
    detach = () => {},
    feed,
    onFee,
    unavailable,
  }: {
    chain: Chain
    name: string
    block: Block
    pool: Pool | null
    inspect?: (id: string, block?: Block) => void
    recent: Block[]
    explore: (b: Block) => void
    backlog?: number
    streetCount?: number
    processorHistory?: boolean
    monero?: import('./mods/streets').StreetFeed
    marketSupported: boolean
    estimated?: boolean
    register?: (panel: import('svelte').Snippet<[string, boolean]>) => () => void
    inlinePage?: string
    detach?: (section: string) => void
    feed: string
    onFee: (value?: string, estimate?: string, price?: number) => void
    unavailable: string
  } = $props()
  let stats = $state<{
    rate: number
    at: number
    halfHour: number
    hour: number
    queued?: number
    vsize?: number
  } | null>(null)
  onMount(() => {
    if (monero) return
    const stop = new AbortController()
    async function refresh() {
      try {
        const res = await fetch(relayBase + '/stats/' + chain, {
          signal: AbortSignal.any([stop.signal, AbortSignal.timeout(27000)]),
        })
        if (!res.ok) throw Error()
        stats = await res.json()
      } catch {
        stats = null
      }
    }
    refresh()
    const timer = setInterval(refresh, 32000)
    return () => {
      stop.abort()
      onFee()
      clearInterval(timer)
    }
  })
  onMount(() => (inlinePage ? undefined : register(content)))
  let expanded = $state(false)
  let root = $state<HTMLDivElement>(),
    trigger = $state<HTMLButtonElement>()
  async function toggle() {
    expanded = !expanded
    if (!expanded) return
    tab = 'Stats'
    await tick()
    root?.querySelector<HTMLButtonElement>('.panel button')?.focus({ preventScroll: true })
  }
  function choose(action: () => void) {
    expanded = false
    if (root?.contains(document.activeElement)) trigger?.focus({ preventScroll: true })
    action()
  }
  function outside(e: Event) {
    if (expanded && !root?.contains(e.target as Node)) expanded = false
  }
  function keys(e: KeyboardEvent) {
    if (!expanded || !root?.contains(e.target as Node)) return
    if (e.key === 'Escape') {
      e.preventDefault()
      expanded = false
      trigger?.focus()
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const options = [...root.querySelectorAll<HTMLButtonElement>('.panel button')].filter(
      (b) => b.offsetWidth > 0 && !b.disabled,
    )
    const i = options.indexOf(e.target as HTMLButtonElement)
    if (i < 0) {
      options[e.key === 'ArrowDown' ? 0 : options.length - 1]?.focus()
      return
    }
    options[(i + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus()
  }
  const formatFee = (value: number) => rate(value) + ' ' + unit(chain)
  let samples = $state.raw<{ minute: number; count: number }[]>([])
  let sampledSource = $state('')
  let lastSample = -1
  $effect(() => {
    if (!pool || !inlinePage) return
    const key = 'txstreet.pool.v1.' + chain + '.' + (pool.source ?? chain)
    const now = Date.now()
    const minute = Math.floor(now / 60000)
    if (minute === lastSample && sampledSource === key) return
    const changed = sampledSource !== key
    sampledSource = key
    lastSample = minute
    let raw = '[]'
    try {
      raw = localStorage.getItem(key) ?? '[]'
    } catch {
      if (!changed) raw = JSON.stringify(samples)
    }
    samples = poolHistory(raw, now, pool.ids.length)
    try {
      localStorage.setItem(key, JSON.stringify(samples))
    } catch {}
  })
  let tab = $state('Stats')
  let preferences = $state(pins(''))
  let page = $state(0)
  const key = () => 'txstreet.stats.v1.' + chain
  onMount(() => {
    try {
      preferences = pins(localStorage.getItem(key()))
    } catch {}
  })
  const eth = $derived(chain === 'eth')
  const customStats = $derived($modStats.filter((item) => item.chain === chain))
  const cashRate = $derived(
    chain === 'bch' && pool?.rows.length
      ? (median(pool.rows.map((t) => t.fee)) ?? undefined)
      : undefined,
  )
  const rates = $derived(
    (chain === 'bch' ? block.rows.slice(1) : block.rows).map((t) => t.fee).filter(Number.isFinite),
  )
  const now = $derived($clock)
  let seed = $state.raw<Awaited<ReturnType<typeof historySeries>>>()
  const history = $derived(observedStats(recent, cache[chain] ?? new Map()))
  const confirmedTPS = $derived(
    monero?.samples?.at(-1)?.tps ??
      block.confirmedTPS ??
      history.tps ??
      seedThroughput(seed, block, now),
  )
  const number = (v: number | null | undefined, suffix = '') =>
    v == null ? '—' : v.toLocaleString(undefined, { maximumFractionDigits: 2 }) + suffix
  let quote = $state<Quote>()
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 4,
    minimumFractionDigits: 2,
  })
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
  const fresh = $derived(quote && now - Date.parse(quote.last_updated) < 900000 ? quote : undefined)
  $effect(() => {
    if (!marketSupported) {
      quote = undefined
      return
    }
    return quotes.subscribe((data) => (quote = data[chain]))
  })
  $effect(() => {
    if (monero) return
    const value =
      chain === 'bch' ? cashRate : stats && now - stats.at < 90000 ? stats.rate : undefined
    onFee(
      value == null ? undefined : formatFee(value),
      transferLabel(chain, value, fresh?.current_price),
      fresh?.current_price,
    )
  })
  const paid = $derived.by(() => {
    if (monero)
      return median(block.rows.map((t) => parseFloat(t.paid ?? '')).filter(Number.isFinite))
    const rows = eth ? block.rows : block.rows.slice(1)
    if (!rows.length || rows.some((t) => t.paid == null)) return null
    return median(rows.map((t) => Number(t.paid) / (eth ? 1e18 : 1e8)))
  })
  const medianRate = $derived(median(rates))
  const highRate = $derived(rates.length ? rates.reduce((a, b) => Math.max(a, b)) : null)
  const senders = $derived(eth ? new Set(block.rows.map((t) => t.from).filter(Boolean)).size : 0)
  const metrics = $derived.by(() => {
    const items: { id: string; label: string; value: string; group: string; n?: number | null }[] =
      []
    let group = 'Network'
    function add(id: string, label: string, value: string, n?: number | null) {
      items.push({ id, label, value, group, n })
    }
    const num = (id: string, label: string, n?: number | null, suffix = '') =>
      add(id, label, number(n, suffix), n)
    const fee = (id: string, label: string, n?: number | null) =>
      add(id, label, n == null ? '—' : formatFee(n), n)
    num('pending', pool?.coverageLimit ? 'Limited' : 'Pending', pool?.ids.length)
    if (monero) {
      const x = monero.stats ?? {}
      const value = (key: string) => (typeof x[key] === 'number' ? Number(x[key]) : undefined)
      num('arrivals', 'New pending/s', value('New pending/s'))
      num('incomingBytes', 'New bytes/s', value('New pending bytes/s'))
      num('poolBytes', 'Pool size', value('Pool bytes'), ' B')
      const cash = (key: string) => (typeof x[key] === 'string' ? parseFloat(String(x[key])) : null)
      add('poolFees', 'Pool fees', String(x['Pool fees'] ?? '—'), cash('Pool fees'))
      add('poolMedian', 'Median pool fee', String(x['Median fee'] ?? '—'), cash('Median fee'))
      fee('poolRate', 'Median pool rate', cash('Median fee rate'))
      add(
        'fee',
        'Next block median',
        monero.rate ?? '—',
        monero.rate ? parseFloat(monero.rate) : null,
      )
      num('difficulty', 'Difficulty', value('Difficulty'))
      add('hashrate', 'Hashrate', String(x['Network hashrate'] ?? '—'), cash('Network hashrate'))
    } else {
      num('arrivals', 'New pending/s', pendingRate(pool?.observations, now))
      add(
        'outside',
        'Backlog',
        (estimated && backlog != null ? '≈' : '') + number(backlog),
        backlog,
      )
      if (chain === 'bch') fee('fee', 'Pending median', cashRate)
      else fee('fee', eth ? 'Gas price' : 'Fast fee', stats?.rate)
      if (eth) {
        fee('base', 'Base fee', block.baseFee)
        fee(
          'next',
          'Next base fee',
          block.baseFee != null && block.limit
            ? nextBase(block.baseFee, block.used, block.limit)
            : null,
        )
        num('queued', 'RPC queued', stats?.queued)
      } else {
        num(
          'vsize',
          chain === 'bch' ? 'Pool size' : 'Pool vsize',
          stats?.vsize != null ? stats.vsize / 1e6 : null,
          chain === 'bch' ? ' MB' : ' MvB',
        )
        if (chain !== 'bch') {
          add(
            'difficulty',
            'Difficulty',
            block.difficulty ? compact.format(block.difficulty) : '—',
            block.difficulty,
          )
          fee('half', '30 min fee', stats?.halfHour || null)
          fee('hour', '1 hour fee', stats?.hour || null)
        }
        const period = chain !== 'ltc' ? 210000 : 840000
        num('halving', 'Halving in', period - (block.height % period), ' blocks')
      }
    }
    group = 'Latest block'
    add(
      'age',
      'Last block',
      blockAge(block.timestamp, now),
      Math.max(0, Math.floor(now / 1000) - block.timestamp),
    )
    if (!monero) num('bytes', 'Block size', block.bytes ? block.bytes / 1000 : null, ' kB')
    add('height', 'Height', '#' + block.height.toLocaleString(), block.height)
    num(
      'load',
      eth ? 'Gas used' : chain === 'bch' ? 'Reference usage' : 'Weight',
      block.limit ? (block.used / block.limit) * 100 : null,
      '%',
    )
    num('used', eth ? 'Gas consumed' : chain === 'bch' ? 'Block bytes' : 'Weight units', block.used)
    num(
      'limit',
      eth ? 'Gas limit' : chain === 'bch' ? 'Reference bytes' : 'Weight limit',
      block.limit,
    )
    num('tx', 'Transactions', block.rows.length)
    fee('median', 'Median rate', medianRate)
    fee('high', 'Highest rate', highRate)
    if (eth) {
      num(
        'gasDiff',
        'Gas vs target',
        block.limit ? 100 * (block.used / Math.floor(block.limit / 2) - 1) : null,
        '%',
      )
      num('target', 'Gas target', Math.floor(block.limit / 2))
      num('senders', 'Senders', senders)
      const covered = block.rows.filter((t) => t.used != null).length
      add('receipts', 'Receipts', number(covered) + ' / ' + number(block.rows.length), covered)
      const fields = {
        operations: 'User op logs',
        transfers: 'Transfer logs',
        blobs: 'Blobs',
        authorizations: 'Authorizations',
      }
      for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
        const total = block.rows.reduce((sum, t) => sum + (t[field] ?? 0), 0)
        const partial =
          (field === 'operations' || field === 'transfers') && covered < block.rows.length
        num(field, fields[field], partial && !total ? null : total, partial ? '+' : '')
      }
    }
    if (monero) {
      group = 'Recent blocks'
      num('tps', 'Confirmed TPS', confirmedTPS)
      const x = monero.stats ?? {}
      const reading = (key: string, fallback: number | null = null) =>
        x[key] != null ? parseFloat(String(x[key])) : fallback
      num('interval', 'Median interval', reading('Median block interval', history.interval), ' s')
      num('typical', 'Median tx/block', reading('Median transactions per block', history.tx))
      num('typicalSize', 'Median block size', reading('Median block size'), ' B')
      num(
        'usage',
        chain === 'bch' ? 'Median bytes' : 'Median weight',
        reading('Median block weight'),
      )
    } else {
      group = 'Recent · ' + history.count + ' linked block' + (history.count === 1 ? '' : 's')
      num('tps', 'Confirmed TPS', confirmedTPS)
      num('interval', 'Median interval', history.interval, ' s')
      num('typical', 'Median tx/block', history.tx)
      num(
        'usage',
        eth ? 'Median gas' : chain === 'bch' ? 'Median bytes' : 'Median weight',
        history.used,
      )
    }
    if (marketSupported) {
      group = 'Market · USD'
      const cost = fresh && paid != null ? paid * fresh.current_price : null
      add('usdPrice', 'Price', fresh ? usd.format(fresh.current_price) : '—', fresh?.current_price)
      add('usdFee', 'Median fee', cost == null ? '—' : usd.format(cost), cost)
      add(
        'usdCap',
        'Market cap',
        fresh?.market_cap ? '$' + compact.format(fresh.market_cap) : '—',
        fresh?.market_cap,
      )
      add(
        'usdVol',
        '24h volume',
        fresh?.total_volume ? '$' + compact.format(fresh.total_volume) : '—',
        fresh?.total_volume,
      )
      add(
        'usdSupply',
        'Circulating',
        fresh?.circulating_supply
          ? compact.format(fresh.circulating_supply) + ' ' + chain.toUpperCase()
          : '—',
        fresh?.circulating_supply,
      )
    }
    return items
  })
  function selected(ids: string[]) {
    return ids.flatMap((id) => metrics.filter((m) => m.id === id))
  }
  const bar = $derived(selected(preferences.bar.filter((id) => id !== 'fee')))
  function save(next: typeof preferences) {
    preferences = next
    try {
      localStorage.setItem(key(), JSON.stringify(next))
    } catch {}
  }
  function pin(id: string) {
    const list = preferences.bar
    const removing = list.includes(id)
    save({ sign: [], bar: removing ? list.filter((v: string) => v !== id) : [...list, id] })
    page = removing ? 0 : -1
  }
  const metricKey = (label: string) =>
    label === 'Limited'
      ? 'Pending'
      : label === 'Transactions'
        ? 'Block_transactions'
        : label.replaceAll(' ', '_').replaceAll('/', '~')
  let storedKeys = $state.raw<string[]>([])
  type Point = { at: number; n: number; text: string }
  let series = $state.raw<Record<string, Point[]>>({})
  $effect(() => {
    if (inlinePage) return
    const source = feed
    const chainID = chain
    const stop = new AbortController()
    const data: Record<string, Point[]> = {}
    series = {}
    seed = undefined
    if (processorHistory)
      void historySeries(chainID, '15m', stop.signal)
        .then((saved) => {
          if (stop.signal.aborted) return
          seed = saved
          for (const [id, rows] of Object.entries(saved)) {
            const live = data[id] ?? []
            data[id] = [
              ...rows.filter((r) => r.at < (live[0]?.at ?? Infinity) - 2000),
              ...live,
            ].slice(-180)
          }
          storedKeys = Object.keys(saved)
          series = { ...data }
        })
        .catch(() => {})
    storedKeys = []
    function sample() {
      if (feed !== source) return
      const at = Date.now()
      for (const id in data) data[id] = data[id].filter((p) => at - p.at < 900000)
      for (const item of metrics) {
        if (item.n == null || !Number.isFinite(item.n)) continue
        data[item.id] = [...(data[item.id] ?? []).slice(-179), { at, n: item.n, text: item.value }]
      }
      series = { ...data }
    }
    const first = setTimeout(sample, 0)
    const timer = setInterval(sample, 5000)
    return () => {
      stop.abort()
      clearTimeout(first)
      clearInterval(timer)
    }
  })
</script>

<svelte:window onpointerdown={outside} onfocusin={outside} onkeydowncapture={keys} />
{#if inlinePage}
  {#if inlinePage === 'Stats' || inlinePage === 'Charts'}{@render content(inlinePage, true)}{/if}
{:else}
  <Readings count={bar.length} bind:page>
    {#snippet children(first, capacity)}
      {#each bar.slice(first, first + capacity) as item (item.id)}
        <button
          class={{ reading: true, inventory: item.id === 'pending', meter: item.id === 'load' }}
          title={item.id === 'pending'
            ? pool
              ? (streetCount == null
                  ? ''
                  : streetCount.toLocaleString() +
                    ' on street · ' +
                    pool.ids.length.toLocaleString() +
                    ' in pool · ') +
                feed +
                ' · ' +
                (pool.reconnecting ? 'Reconnecting' : pool.stream ? 'Live' : 'Snapshot') +
                ' · ' +
                new Date(pool.at).toLocaleTimeString()
              : unavailable
            : item.label + ' · ' + item.value}
          onclick={() => detach(metricKey(item.label))}
        >
          {#if item.n != null}<StatChart
              mini
              label={item.label}
              value={item.value}
              points={series[item.id] ?? []}
            />{/if}
          <small>
            {item.id === 'pending' && pool?.reconnecting
              ? 'Reconnecting'
              : item.id === 'pending' && !pool
                ? 'Blocks only'
                : item.id === 'tps'
                  ? 'TPS'
                  : item.label}{item.id === 'load'
              ? ' · ' + (block.limit ? Math.round((100 * block.used) / block.limit) + '%' : '—')
              : ''}
          </small>
          <b>{item.id === 'load' ? number(block.rows.length, ' tx') : item.value}</b>
          {#if item.id === 'load' && block.limit > 0}<progress
              aria-label={item.label}
              max={block.limit}
              value={block.used}
            ></progress>{/if}
        </button>
      {/each}
    {/snippet}
  </Readings>
  <div class="tools" bind:this={root}>
    <DataToggle bind:trigger {name} {expanded} {toggle} />
    {#if expanded}
      {@render content(tab, false)}
    {/if}
  </div>
{/if}

{#snippet content(section: string, floating: boolean)}
  {const chart = $derived(
    !['Stats', 'Overview', 'Charts', 'Blocks', 'Transactions'].includes(section),
  )}
  <div
    class={{ panel: true, explorerMenu: true, detached: floating }}
    role="group"
    aria-label={name + (inlinePage ? ' data' : ' street tools')}
  >
    {#if !chart}<div class="surfaceHeading">
        <img src={'/art/' + chain + '.png'} alt="" />
        <strong>{name} data</strong>
        <span
          class={{
            surfaceBadge: true,
            live:
              !!pool?.stream && (!monero || monero.stats?.['Pending source'] === 'ZeroMQ + RPC'),
            warning: !pool,
          }}
          title={pool ? feed + ' · ' + new Date(pool.at).toLocaleTimeString() : unavailable}
        >
          {pool
            ? pool.reconnecting
              ? 'Reconnecting'
              : pool.stream && (!monero || monero.stats?.['Pending source'] === 'ZeroMQ + RPC')
                ? 'Live'
                : 'Snapshot'
            : 'Blocks only'}
        </span>
      </div>
    {/if}
    {#if !floating}<div class="tabs controlTabs">
        {#each ['Stats', 'Blocks', 'Transactions'] as label}
          <button
            aria-pressed={section === label}
            onclick={() => {
              tab = label
              root?.querySelector('.panel')?.scrollTo(0, 0)
            }}
          >
            {label}
          </button>
        {/each}
        <button
          class="detach"
          title="Open in window"
          aria-label={'Open ' + section + ' in window'}
          onclick={() => choose(() => detach(section))}
        >
          ↗
        </button>
      </div>{/if}
    {#if section === 'Blocks' || (inlinePage && section === 'Charts')}
      <div class="surfaceSheet" hidden={section !== 'Blocks'}>
        <RecentBlocks
          chart={section === 'Charts'}
          {chain}
          {recent}
          openBlock={(b) => choose(() => explore(b))}
        />
      </div>
    {:else if section === 'Transactions'}
      <DataTransactions {chain} {pool} {block} inspect={(id, b) => choose(() => inspect(id, b))} />
    {/if}
    {#if inlinePage && section === 'Charts'}
      <Charts {chain} {recent} {samples} {feed} open={(b) => choose(() => explore(b))} />
    {:else if chart}
      {const entry = $derived(metrics.find((m) => metricKey(m.label) === section))}
      <div class="singleStat surfaceSheet">
        {#if entry}<HistoryChart
            {chain}
            metric={entry.id}
            stored={storedKeys.includes(entry.id)}
            label={entry.label}
            value={entry.value}
            points={series[entry.id] ?? []}
          />{:else}Unavailable{/if}
      </div>
    {:else if ['Stats', 'Overview', 'Charts'].includes(section)}
      <div class="surfaceSheet">
        {#if !inlinePage}<div class="hint">
            <span>Pin to header or open a live chart.</span><button
              onclick={() => {
                save(pins(''))
                page = 0
              }}
            >
              Reset
            </button>
          </div>{/if}
        {#if !inlinePage && section === 'Stats' && customStats.length}
          <h3 class="sectionTitle">Mod stats</h3>
          {#each customStats as item}
            <div class="metric modMetric" data-chain={chain} data-mod-id={item.id}>
              <span title={item.id}>{item.label}</span>
              {#if item.name !== item.label}<small title={item.id}>· {item.name}</small>{/if}
              <b>{item.value}</b>
            </div>
          {/each}
        {/if}
        {#each metrics as item, i (item.id)}
          {#if item.group !== metrics[i - 1]?.group}<h3 class="sectionTitle">
              {item.group}
            </h3>{/if}
          <div class="metric">
            <span>{item.label}</span><b>{item.value}</b>
            {#if !inlinePage}
              {#if item.id === 'fee'}
                <small title="Shown under the coin name">On coin</small>
              {:else}
                <button
                  aria-label={'Pin ' + item.label + ' to header'}
                  title={preferences.bar.includes(item.id) ? 'Unpin from header' : 'Pin to header'}
                  aria-pressed={preferences.bar.includes(item.id)}
                  onclick={() => pin(item.id)}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill={preferences.bar.includes(item.id) ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linejoin="round"
                    stroke-linecap="round"
                    aria-hidden="true"
                  >
                    <path d="m14 3 7 7-3 1-4 4v4l-9-9h4l4-4zM9.5 14.5 3 21" />
                  </svg>
                </button>
              {/if}
              <button
                aria-label={'Open ' + item.label + ' chart'}
                title="Open live chart"
                onclick={() => choose(() => detach(metricKey(item.label)))}
              >
                <svg
                  width="15"
                  height="14"
                  viewBox="0 0 16 14"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  aria-hidden="true"
                >
                  <path d="M1 11L6 5L9 8L15 1M1 13H15" />
                </svg>
              </button>
            {/if}
          </div>
        {/each}
      </div>
      {#if marketSupported}<p>
          <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer">CoinGecko</a> · {fresh
            ? new Date(fresh.last_updated).toLocaleTimeString()
            : 'Quotes unavailable'} · Median fee uses the latest block and current price.
        </p>{/if}
      {#if monero}<p>
          {monero.error ??
            (pool
              ? pool.stream
                ? (monero.stats?.['Pending source'] ?? 'RPC')
                : 'RPC snapshot'
              : 'Blocks only')} · New pending/s uses up to five minutes of observed arrivals. Pending
          capacity uses transaction bytes to estimate weight. Confirmed blocks report actual weight.
        </p>
      {:else}<p>
          New pending/s counts new IDs seen on this feed over up to 60 seconds. Confirmed TPS uses
          linked blocks.
        </p>
        {#if history.count < 2}<p>
            Waiting for linked blocks to measure {confirmedTPS == null
              ? 'throughput and '
              : ''}block intervals.
          </p>{/if}{/if}
    {/if}
  </div>
{/snippet}

<style>
  .panel.detached {
    position: relative;
    inset: auto;
    width: 100%;
    height: 100%;
    max-height: none;
    box-shadow: none;
    border: 0;
    border-radius: 0;
    overflow: auto;
    z-index: auto;
  }
  .panel.detached .surfaceHeading {
    margin-bottom: 10px;
  }
  .panel .tabs button {
    padding: 6px 8px;
    font-size: 12px;
  }
  .panel .detach {
    margin-left: auto;
    color: var(--link);
    font-size: 17px;
    padding: 4px 9px;
  }
  .singleStat {
    height: 100%;
    padding: 10px 12px;
    color: var(--muted);
  }
  .panel .metric button {
    display: inline-grid;
    place-items: center;
    color: var(--muted);
    height: 28px;
  }
  .panel .metric button[aria-pressed='true'] {
    color: var(--link);
    background: var(--selected);
    border-color: var(--link);
  }
  .panel a {
    color: var(--link);
  }
  .tools {
    position: relative;
    flex: none;
  }
  .panel {
    right: 6px;
    width: min(400px, calc(100cqw - 12px));
  }
  :global(.reverse) .panel {
    left: 6px;
    right: auto;
  }
  .panel .tabs {
    position: sticky;
    top: -12px;
    padding: 8px 0;
    margin: -8px 0 2px;
    z-index: 1;
    background: var(--page);
  }
  .hint,
  .metric,
  p {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.5;
    padding: 8px 0;
  }
  .hint,
  .metric {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .hint {
    gap: 10px;
    justify-content: space-between;
  }
  .metric {
    border-top: 1px solid var(--rule);
  }
  .modMetric {
    overflow-wrap: anywhere;
  }
  .modMetric small {
    max-width: 35%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .metric b {
    color: var(--ink);
    font-weight: 550;
    padding-right: 5px;
    margin-left: auto;
    text-align: right;
    overflow-wrap: anywhere;
  }
  .panel :is(.metric, .hint) button {
    padding: 4px 7px;
    font-size: 12px;
    font-weight: 550;
    border-radius: 6px;
    border: 1px solid var(--rule);
  }
</style>
