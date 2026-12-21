<script lang="ts">
  import { tick } from 'svelte'
  import StatChart from '../StatChart.svelte'
  import DataToggle from '../DataToggle.svelte'
  import PassengerCard from '../PassengerCard.svelte'
  import BusInterior from '../BusInterior.svelte'
  import { short, rate, type Transaction } from '../live'
  import type { Chain } from '../features'
  import type { Network } from './types'
  import type { StreetFeed } from './streets'
  import { modStats } from './stats.mjs'
  let {
    network,
    feed,
    target = '',
    open,
  }: {
    network: Network
    feed?: StreetFeed
    target?: string
    open: (key: string) => void
  } = $props()
  const chain = $derived(network.symbol as Chain)
  const archive = $derived(feed?.archive ?? [])
  const head = $derived(archive[0])
  const live = $derived(feed?.live)
  const pool = $derived(live?.pool)
  const unit = $derived(network.feeUnit ?? 'fee/unit')
  const sizeUnit = $derived(network.sizeUnit ?? 'units')
  const status = $derived(
    feed?.error ?? (!feed ? 'Connecting…' : pool ? 'Snapshot' : 'Blocks only'),
  )
  const kind = $derived(target.split('/')[0])
  const id = $derived(decodeURIComponent(target.split('/')[1] ?? ''))
  const shop = $derived(network.shops?.find((s) => s.id === id)?.name ?? network.name)
  let expanded = $state(false)
  let tab = $state('Stats')
  let root = $state<HTMLDivElement>()
  let trigger = $state<HTMLButtonElement>()
  let filter = $state('')
  let count = $state(80)
  let view = $state({ x: 0, y: 0, z: 1 })
  const tps = $derived(feed?.samples?.at(-1)?.tps)
  const number = (value?: number) =>
    value?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'
  const section = $derived(target ? id : tab)
  const block = $derived(
    kind === 'height'
      ? archive.find((b) => b.height === Number(id))
      : kind === 'tx'
        ? archive.find((b) => b.rows.some((r) => r.id === id))
        : undefined,
  )
  const bus = $derived(
    kind === 'height' && live ? live.buses[Number(id) - live.block.height - 1] : undefined,
  )
  const tx = $derived(
    kind === 'tx' ? (block?.rows.find((r) => r.id === id) ?? live?.seats.rows.get(id)) : undefined,
  )
  const rows = $derived.by(() => {
    if (kind === 'height')
      return block?.rows ?? bus?.ids?.map((i) => live!.seats.rows.get(i)!) ?? []
    const list = pool?.rows ?? head?.rows ?? []
    return kind === 'shop' ? list.filter((r) => r.activity === id) : list
  })
  const filtered = $derived(
    filter ? rows.filter((r) => r.id.toLowerCase().includes(filter.toLowerCase())) : rows,
  )
  const ids = $derived(rows.map((r) => r.id))
  const byId = $derived(new Map(rows.map((r) => [r.id, r])))
  function show(key: string) {
    expanded = false
    open(key)
  }
  function inspect(id: string) {
    show('tx/' + encodeURIComponent(id))
  }
  function height(n: number) {
    show('height/' + n)
  }
  function outside(event: Event) {
    if (expanded && !root?.contains(event.target as Node)) expanded = false
  }
  function time(t: number) {
    return new Date(t * 1000).toLocaleString()
  }
</script>

<svelte:window
  onpointerdown={outside}
  onfocusin={outside}
  onkeydown={(e) => {
    if (expanded && e.key === 'Escape') {
      expanded = false
      trigger?.focus()
    }
  }}
/>
{#if !target}
  <button class="reading meter" onclick={() => show('data/TPS')}>
    <small>TPS</small><b>{number(tps)}</b>
  </button>
  <button class="reading inventory" onclick={() => show('data/Pending')}>
    <small>{pool ? 'Pending' : status}</small><b>{pool?.ids.length.toLocaleString() ?? '—'}</b>
  </button>
  <div class="tools" bind:this={root}>
    <DataToggle
      name={network.name}
      bind:trigger
      {expanded}
      toggle={async () => {
        expanded = !expanded
        tab = 'Stats'
        filter = ''
        if (expanded) {
          await tick()
          root?.querySelector<HTMLButtonElement>('.tabs button')?.focus({ preventScroll: true })
        }
      }}
    />
    {#if expanded}
      <div class="panel explorerMenu" role="group" aria-label={network.name + ' street tools'}>
        {@render heading()}
        <div class="tabs controlTabs">
          {#each ['Stats', 'Blocks', 'Transactions'] as label}
            <button
              aria-pressed={tab === label}
              onclick={() => {
                tab = label
                filter = ''
                count = 80
              }}
            >
              {label}
            </button>
          {/each}
          <button aria-label={'Open ' + tab + ' in window'} onclick={() => show('data/' + tab)}>
            ↗
          </button>
        </div>
        {@render content()}
      </div>
    {/if}
  </div>
{:else}
  <div class="record">
    {@render heading()}
    {@render content()}
  </div>
{/if}

{#snippet heading()}
  <div class="surfaceHeading">
    <strong>
      {network.name} · {kind === 'tx'
        ? 'Transaction'
        : kind === 'height'
          ? 'Block'
          : kind === 'shop'
            ? shop
            : target
              ? section
              : 'Data'}
    </strong>
    <span class="surfaceBadge" title={network.relay}>{status}</span>
  </div>
{/snippet}

{#snippet stat(label: string, value: string | number)}
  <div class="metric">
    <span>{label}</span><b>{typeof value === 'number' ? value.toLocaleString() : value}</b>
  </div>
{/snippet}

{#snippet content()}
  <div class="surfaceSheet">
    {#if !head}<p role="status">{status}</p>
    {:else if kind === 'data' && (section === 'TPS' || section === 'Pending')}
      {const field = $derived(section === 'TPS' ? 'tps' : 'pending')}
      <StatChart
        label={section}
        value={number(feed?.samples?.at(-1)?.[field])}
        gap={Math.max(12000, (network.pollMs ?? 5000) * 2.5)}
        points={(feed?.samples ?? []).flatMap((s) => {
          const n = s[field]
          return n == null ? [] : [{ at: s.at, n, text: number(n) }]
        })}
      />
    {:else if kind === 'tx'}
      <PassengerCard {chain} {network} {id} {tx} watch={[]} visible={true} />
      {@render stat('ID', id)}
      {#if tx}
        {#if block}
          <button onclick={() => height(block.height)}>
            Confirmed in #{block.height.toLocaleString()} ↗
          </button>
        {:else}
          {@render stat('Status', 'Pending')}
          {const index = $derived(live?.seats.assignments.get(id))}
          {#if index != null}<button onclick={() => height(head.height + 1 + index)}>
              Forecast #{(head.height + 1 + index).toLocaleString()} ↗
            </button>{/if}
        {/if}
        {@render stat('Fee rate', rate(tx.fee) + ' ' + unit)}
        {@render stat('Size', tx.size.toLocaleString() + ' ' + sizeUnit)}
        {#if tx.amount}{@render stat('Amount', tx.amount)}{/if}
        {#if tx.paid}{@render stat('Total fee', tx.paid)}{/if}
        {#if tx.seen}{@render stat('First seen', time(tx.seen))}{/if}
      {:else}<p>Outside the current feed and recent blocks.</p>{/if}
    {:else if kind === 'height'}
      {#if block || bus}
        {@render stat('Status', block ? 'Confirmed' : 'Forecast · inclusion may change')}
        {#if block}
          {@render stat('Hash', block.id)}
          {@render stat('Time', time(block.timestamp))}
          {#if block.producer}{@render stat('Producer', block.producer)}{/if}
        {/if}
        {@render stat(
          'Capacity',
          (block?.used ?? rows.reduce((n, r) => n + r.size, 0)).toLocaleString() +
            ' / ' +
            (block?.limit ?? head.limit).toLocaleString() +
            ' ' +
            sizeUnit,
        )}
        {#if rows.length}
          <BusInterior
            bind:view
            {network}
            {chain}
            {ids}
            matches={ids}
            rows={byId}
            trace={() => {}}
            {inspect}
            price={(r: Transaction) => r.fee}
            watch={[]}
            confirmed={!!block}
            load={block ? block.used / block.limit : bus!.load}
          />
        {/if}
        {@render list()}
      {:else}<p>This height is outside the current forecast and observed blocks.</p>{/if}
    {:else if kind === 'shop' || section === 'Transactions'}
      <p>{pool ? 'Pending' : 'Last observed block #' + head.height.toLocaleString()}</p>
      {@render list()}
    {:else if section === 'Blocks'}
      {#each archive as b}
        <button onclick={() => height(b.height)}>
          <b>#{b.height.toLocaleString()}</b>
          {time(b.timestamp)} · {b.rows.length.toLocaleString()} tx
        </button>
      {/each}
    {:else}
      <button onclick={() => height(head.height)}>
        Latest block <b>#{head.height.toLocaleString()} ↗</b>
      </button>
      {@render stat('Block time', time(head.timestamp))}
      {@render stat(
        'Block usage',
        head.used.toLocaleString() + ' / ' + head.limit.toLocaleString() + ' ' + sizeUnit,
      )}
      {@render stat('Confirmed TPS', number(tps))}
      {@render stat('Pending', pool?.rows.length ?? 'Unavailable')}
      {#if feed?.rate}{@render stat('Next block median', feed.rate)}{/if}
      {#each Object.entries(feed?.stats ?? {}) as [k, v]}{@render stat(k, v)}{/each}
      {#each $modStats.filter((s) => s.chain === chain) as s}{@render stat(s.label, s.value)}{/each}
      {@render stat('Source', network.relay)}
    {/if}
  </div>
{/snippet}

{#snippet list()}
  <input
    type="search"
    placeholder={'Filter ' + rows.length.toLocaleString() + ' transactions'}
    aria-label="Filter transactions"
    bind:value={filter}
  />
  {#each filtered.slice(0, count) as row (row.id)}
    <button onclick={() => inspect(row.id)}><b>{short(row.id)}</b> {rate(row.fee)} {unit}</button>
  {:else}<p>{filter ? 'No matches' : 'No transactions'}</p>{/each}
  {#if count < filtered.length}<button onclick={() => (count += 80)}>Show more</button>{/if}
{/snippet}

<style>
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
  .tabs {
    margin-block: 8px;
  }
  .tabs button {
    font-size: 12px;
    padding: 6px 8px;
  }
  .tabs button:last-child {
    margin-left: auto;
  }
  .record {
    height: 100%;
    overflow: auto;
    padding: 16px;
    background: var(--page);
  }
  .surfaceHeading {
    margin-bottom: 10px;
    flex-wrap: wrap;
    overflow-wrap: anywhere;
  }
  .surfaceSheet {
    padding: 12px;
    overflow-wrap: anywhere;
    color: var(--ink);
    font-size: 13px;
  }
  .surfaceSheet > button,
  .metric {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 11px 4px;
    background: transparent;
    border-bottom: 1px solid var(--rule);
    color: var(--muted);
    text-align: left;
  }
  .metric span {
    flex: none;
  }
  .metric b {
    font-weight: 550;
    color: var(--ink);
    text-align: right;
  }
  .surfaceSheet > button {
    color: var(--link);
  }
  .surfaceSheet > button:hover {
    background: var(--selected);
  }
  input {
    width: 100%;
    margin-top: 10px;
    padding: 8px;
  }
  .meter {
    margin-left: auto;
  }
  .inventory {
    margin-right: auto;
  }
  @container (max-width:560px) {
    .meter {
      display: none;
    }
    .inventory {
      margin: auto;
    }
  }
  @container (max-width:400px) {
    .inventory {
      display: none;
    }
    .tools {
      margin-inline: auto;
    }
  }
</style>
