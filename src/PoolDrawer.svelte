<script lang="ts">
  import BusInterior from './BusInterior.svelte'
  import { projectInfo, cashName } from './venues.mjs'
  import { describe, registry } from './contracts'
  import { busStats, tipAt, compareBus } from './insights.mjs'
  import { unit, type Transaction } from './live'
  import { services } from './mods/core'
  import type { forecast, Pool } from './mempool'
  import { waitingLabel } from './gasEstimate.mjs'
  import { amount, rate, short, type Block } from './live'
  import type { Chain } from './features'
  let {
    streetMaps,
    chain,
    pool: snapshot,
    block: opening,
    projections,
    initial,
    max,
    watch,
    latest,
    history,
    inspectBlock,
    trace,
    highlight,
    inspect: open,
  }: {
    streetMaps?: { ids?: string[]; count: number }[]
    projections?: ReturnType<typeof forecast>
    inspect: (id: string, atBlock: Block, atPool: Pool) => void
    latest: Pool | null
    history: Block[]
    trace: (id: string) => void
    highlight?: (ids?: Set<string>) => void
    inspectBlock: (b: Block, id: string) => void
    watch: string[]
    max: number
    chain: Chain
    pool: Pool
    block: Block
    initial: string
  } = $props()

  let review = $state(false)
  let reason = $state<Transaction['waitReason']>()
  const reasons = ['fee', 'nonce', 'limit'] as const
  let mapTab = $state(true)
  let query = $state(''),
    limit = $state(40),
    sort = $state('Pending order'),
    filter = $state('')
  const openingSlot = $derived(initial.startsWith('bus:') ? Number(initial.slice(4)) : -1)
  let mapView = $state({ x: 0, y: 0, z: 1 })
  const live = $derived(!review)
  const pool = $derived(live && latest ? latest : snapshot)
  const block = $derived(live && history.length ? history[0] : opening)
  const height = $derived(opening.height + openingSlot + 1)
  const slot = $derived(openingSlot < 0 ? -1 : Math.max(0, height - block.height - 1))
  function inspect(id: string) {
    open(id, block, pool)
  }
  const eth = $derived(chain === 'eth')
  const source = $derived(
    eth
      ? (pool.sourceName ?? 'Ethereum relay')
      : chain === 'ltc'
        ? 'Litecoin Space'
        : chain === 'bch'
          ? 'Chaingraph'
          : 'mempool.space',
  )
  const data = $derived(new Map(pool.rows.map((r) => [r.id, r])))
  const initialBuses = $derived(
    $services.get('txstreet.forecast@1')(chain, snapshot, opening, Math.max(max, openingSlot + 1)),
  )
  const buses = $derived(live ? (projections ?? []) : initialBuses)
  const original = $derived(initialBuses[openingSlot])
  const originalIDs = $derived(original && 'ids' in original ? (original.ids as string[]) : [])
  const backlog = $derived(
    Math.max(0, pool.ids.length - buses.reduce((total, b) => total + b.count, 0)),
  )
  const bus = $derived(buses[slot])
  const roster = $derived(
    bus ? ('ids' in bus ? (bus.ids as string[]) : []) : slot < 0 ? pool.ids : [],
  )
  // A capped street can contain only part of the last forecast.
  const windowMap = $derived(
    roster.length > 0 && (review || !streetMaps || streetMaps[slot]?.ids?.length !== roster.length),
  )
  const inside = $derived(mapTab && windowMap)
  const base = $derived(bus && 'base' in bus ? Number(bus.base) : undefined)
  const details = $derived(
    bus ? roster.map((key) => data.get(key)).filter((r): r is Transaction => !!r) : [],
  )
  const stats = $derived(base != null ? busStats(details, base) : null)
  const previous = $derived(originalIDs.length ? compareBus(opening, history, originalIDs) : null)
  const comparison = $derived(review ? previous : null)
  const next = $derived(comparison?.next)
  const landed = $derived(comparison?.landed ?? null)
  let missingOnly = $state(false)
  const top = $derived.by(() => {
    void $registry
    const counts = new Map<string, number>()
    if (eth || chain === 'bch')
      for (const t of details) {
        const name =
          chain === 'bch'
            ? cashName(t.activity)
            : (projectInfo(t.to)?.name ?? describe(t, $registry))
        counts.set(name, (counts.get(name) ?? 0) + 1)
      }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4)
  })
  function price(r: Transaction) {
    return base == null ? r.fee : base + tipAt(r, base)
  }
  const matches = $derived.by(() => {
    const q = query.trim().toLowerCase()
    const found =
      !q && !filter && !missingOnly && !reason
        ? roster
        : roster.filter((key) => {
            const r = data.get(key)
            const title =
              r && chain === 'bch' ? cashName(r.activity) : r && eth ? describe(r, $registry) : ''
            return (
              (!filter || (projectInfo(r?.to)?.name ?? title) === filter) &&
              (!reason || r?.waitReason === reason) &&
              (!missingOnly || !comparison || comparison.missing.has(key)) &&
              (!q || [key, title, r?.from, r?.to].some((x) => x?.toLowerCase().includes(q)))
            )
          })
    if (sort === 'Pending order') return found
    return [...found].sort((a, b) => {
      const x = data.get(a),
        y = data.get(b)
      if (!x || !y) return Number(!!y) - Number(!!x)
      if (sort === 'Value') return Number(BigInt(y.amount) - BigInt(x.amount))
      if (sort === 'Gas limit') return (y.gas ?? 0) - (x.gas ?? 0)
      if (sort === 'Estimated gas') return (y.estimatedGas ?? 0) - (x.estimatedGas ?? 0)
      return price(y) - price(x)
    })
  })
  $effect(() => {
    if (highlight)
      highlight(filter || reason || missingOnly || query.trim() ? new Set(matches) : undefined)
  })
  function compact(r: Pick<Transaction, 'amount'>, showUnit = true) {
    const value = Number(r.amount) / (eth ? 1e18 : 1e8)
    return (
      (value > 0 && value < 0.00001 ? '<0.00001' : Number(value.toPrecision(5))) +
      (showUnit ? ' ' + chain.toUpperCase() : '')
    )
  }
</script>

<aside class={{ poolDrawer: true, mapped: inside && !!bus }}>
  <div class="heading surfaceHeading">
    <img src={'/art/' + chain + '.png'} alt="" />
    <strong>
      {chain.toUpperCase()} · {slot >= 0
        ? 'Block #' + height.toLocaleString() + ' · Pending'
        : 'Mempool'}
    </strong>
    {#if slot < 0 && !review}<button class="sub" onclick={() => (review = true)}>
        Opening snapshot
      </button>{/if}
  </div>
  {#if slot < 0}<h3>{pool.ids.length.toLocaleString()} pending</h3>{/if}
  {#if live && latest?.reconnecting}<div class="meta" role="status">
      Reconnecting · Last snapshot at {new Date(latest.at).toLocaleTimeString()}
    </div>
  {:else if live && !latest}<div class="meta" role="status">
      Pending feed unavailable · Showing the opening snapshot
    </div>
  {:else}<div class="meta">
      {source} · {live
        ? pool.stream
          ? 'Live'
          : 'Auto-updating snapshot'
        : review
          ? slot < 0
            ? 'Opening snapshot'
            : 'Opening forecast'
          : 'Snapshot'} · {new Date(pool.at).toLocaleTimeString()}
    </div>{/if}
  {#if pool.policy && chain !== 'ltc'}<div class="meta">
      Experimental forecast · {pool.policy.name}
    </div>{/if}
  {#if chain === 'btc'}
    <div class="meta">
      {pool.policy ? '' : 'TxStreet forecast · '}
      {pool.rows.length.toLocaleString()} of {pool.ids.length.toLocaleString()} pending transactions have
      fee and size data.
      {#if pool.rows.length}Known pending parents are included first.{/if}
    </div>
  {/if}
  {#if eth && pool.checking && !pool.coverageLimit}
    <div class="meta">
      {pool.checking.toLocaleString()} live transactions awaiting nonce checks · excluded from projections
    </div>
  {/if}
  {#if pool.coverageLimit}
    <div class="meta">
      {pool.streamOnly ? 'Live arrivals only · ' : ''}Up to {pool.coverageLimit.toLocaleString()} candidates
      · rounded ETH values
      {#if pool.checking}
        · {pool.checking.toLocaleString()} awaiting nonce checks{/if}
    </div>
  {/if}
  {#if review}<button
      class="sub"
      onclick={() => {
        review = false
        missingOnly = false
      }}
    >
      ← Return to live data
    </button>{/if}
  {#if bus}
    <div class="headline">
      <strong>{bus.count.toLocaleString()} transactions</strong><b>
        {#if chain === 'bch'}{bus.load > 0 && bus.load < 0.0001
            ? '<0.01'
            : (bus.load * 100).toFixed(2)}% of 32 MB reference{:else}{(bus.load * 100).toFixed(1)}%
          full{/if}
      </b>
    </div>
    <progress max="1" value={bus.load} aria-label="Estimated capacity"></progress>
    {#if eth && slot > 0}
      <div class="meta">
        Estimated from the current pool. New arrivals can change the base fee and transaction order.
      </div>
    {/if}
    {#if windowMap}
      <div class="modes controlTabs">
        <button aria-pressed={inside} onclick={() => (mapTab = true)}>Transaction map</button>
        <button aria-pressed={!inside} onclick={() => (mapTab = false)}>Breakdown</button>
      </div>
    {/if}
    {#if inside}
      {#if roster.length}
        <input
          class="findRider"
          placeholder={eth
            ? 'Find a transaction by ID, address or app'
            : 'Find a transaction by ID'}
          aria-label="Find a transaction"
          bind:value={query}
        />
      {/if}

      <BusInterior
        {chain}
        bind:view={mapView}
        {trace}
        {price}
        {watch}
        ids={roster}
        {matches}
        rows={data}
        {inspect}
        load={bus.load}
        missing={comparison?.missing}
      />
      {#if next && landed !== null}<button class="sub" onclick={() => (mapTab = false)}>
          {landed.toLocaleString()} of {roster.length.toLocaleString()} in the next block →
        </button>{/if}
      {#if filter || missingOnly}<button
          class="sub"
          onclick={() => {
            filter = ''
            missingOnly = false
          }}
        >
          Clear filter
        </button>{/if}
    {:else}
      {#if stats && base != null}
        <div class="metrics">
          <div>Estimated base fee<strong>{rate(base)} gwei</strong></div>
          <div>
            Median effective tip<strong>
              {stats.median == null ? '—' : rate(stats.median)} gwei
            </strong>
          </div>
          <div title={amount(stats.value, 'eth')}>
            Native value<strong>
              {pool.coverageLimit ? '≈ ' : ''}{compact({ amount: stats.value })}
            </strong>
          </div>
          <div>Unique senders<strong>{stats.senders.toLocaleString()}</strong></div>
        </div>
        <div class="meta">
          Estimated gas {Math.round(block.limit * bus.load).toLocaleString()} / {block.limit.toLocaleString()}
        </div>
      {:else}
        <p>
          Estimated size <b>
            {Math.round(bus.load * (chain === 'bch' ? 32e6 : 1e6)).toLocaleString()}
            {chain === 'bch' ? 'B' : 'vB'}
          </b>
        </p>
        {#if 'median' in bus && bus.median != null}<p>
            Median fee <b>{rate(Number(bus.median))} {unit(chain)}</b>
          </p>{/if}
      {/if}
      {#if next && landed !== null}
        <button class="found compare" onclick={() => inspectBlock(next!, '')}>
          {landed.toLocaleString()} of {roster.length.toLocaleString()} confirmed in #{next.height.toLocaleString()}
          ↗
          <small>
            {next.rows.length.toLocaleString()} in the block · {(
              next.rows.length - landed
            ).toLocaleString()} outside this projection
          </small>
        </button>
        {#if comparison?.missing.size}
          <button
            class="sub"
            aria-pressed={missingOnly}
            onclick={() => {
              missingOnly = !missingOnly
              filter = ''
              query = ''
            }}
          >
            {missingOnly
              ? 'Show all transactions'
              : 'Not in this block · ' + comparison.missing.size.toLocaleString()}
          </button>
        {/if}
      {:else if roster.length && slot === 0}
        <div class="meta">
          Projection after #{block.height.toLocaleString()} · {history[0]?.id === block.id
            ? 'Waiting for the next block'
            : 'Next block not observed'}
        </div>
      {/if}
      {#if top.length}
        <div class="groups">
          {#each top as [name, count]}<button
              aria-pressed={filter === name}
              onclick={() => (filter = filter === name ? '' : name)}
            >
              {name} <b>{count}</b>
            </button>{/each}
        </div>
      {/if}
      {#if eth && !roster.length}
        <p>
          No remaining transaction can enter at this base fee. A lower fee in a later block could
          unlock more transactions.
        </p>
      {:else if !roster.length}<p>
          The provider reports the estimated block size without assigning transaction IDs. Search
          the full pool to find a transaction.
        </p>{/if}
    {/if}
    {#if live && previous}<button
        class="sub"
        onclick={() => {
          review = true
          mapTab = false
        }}
      >
        Opening forecast · {previous.landed} of {originalIDs.length} in #{previous.next.height.toLocaleString()}
        →
      </button>{/if}
    <button class="sub" onclick={() => inspect('')}>
      All {pool.ids.length.toLocaleString()} pending ↗
    </button>
  {:else if slot >= 0}
    {#if latest}<p>
        Block #{height.toLocaleString()} isn’t in the current forecast. This view will update when it
        returns.
      </p>
      <button onclick={() => inspect('')}>Open full pool</button>{/if}
    {#if previous}<button
        class="sub"
        onclick={() => {
          review = true
          mapTab = false
        }}
      >
        Compare opening forecast →
      </button>{/if}
  {:else}
    <div class="surfaceSheet">
      {#if eth && buses.length > 1}
        <div class="meta">
          Forecast from the current pool. Empty slots show where the base fee could fall before more
          transactions qualify.
        </div>
      {/if}
      {#each buses as projected, i}
        <button class="txid edgeRow" onclick={() => inspect('bus:' + i)}>
          <span>
            Block #{(block.height + i + 1).toLocaleString()}<small>
              {projected.load > 0 && projected.load < 0.01
                ? '<1'
                : Math.round(projected.load * 100)}% full
              {#if eth && 'base' in projected && typeof projected.base === 'number'}
                · {rate(projected.base)} gwei base
              {/if}
            </small>
          </span>
          <b>{projected.count.toLocaleString()} tx ↗</b>
        </button>
      {/each}
      {#if backlog > 0}<p>Outside pending blocks <b>{backlog.toLocaleString()} tx</b></p>{/if}
      {#if eth && pool.rows.length > 0}
        <div class="meta">
          The street hides very low fee caps, stale entries and long nonce gaps. This list and block
          forecasts include the full inventory.
        </div>
      {/if}
      {#if eth && pool.waiting && pool.nextBaseFee != null && (reasons.some((key) => pool.waiting?.[key]) || reason)}
        <div class="meta">
          Blocked from the next block · Base fee {rate(pool.nextBaseFee)} gwei. Some may fit later blocks.
        </div>
        <div class="groups">
          {#each reasons as key}
            {#if pool.waiting[key] || reason === key}
              <button
                aria-pressed={reason === key}
                onclick={() => (reason = reason === key ? undefined : key)}
              >
                {waitingLabel({ waitReason: key })} <b>{pool.waiting[key].toLocaleString()}</b>
              </button>
            {/if}
          {/each}
        </div>
      {/if}
      {#if eth && !pool.coverageLimit}<p>
          Queued separately <b>{pool.queued?.toLocaleString() ?? 'Unknown'}</b>
        </p>{/if}
    </div>
  {/if}
  {#if slot < 0 || (bus && !inside && roster.length)}
    <div class="tools">
      <input
        aria-label="Search transactions"
        placeholder={eth
          ? 'ID, address or app'
          : chain === 'bch'
            ? 'ID or activity'
            : 'Transaction ID'}
        bind:value={query}
      />
      {#if eth || details.length}
        <select aria-label="Sort transactions" bind:value={sort}>
          <option value="Pending order">{bus ? 'Pending order' : 'Default order'}</option>
          <option value="Price">{eth && !bus ? 'Gas price ↓' : 'Fee rate ↓'}</option>
          <option value="Value">Value ↓</option>
          {#if eth}<option value="Estimated gas">Estimated gas ↓</option>
            <option value="Gas limit">Gas limit ↓</option>{/if}
        </select>
      {/if}
    </div>
    <div class="meta columns">
      {matches.length.toLocaleString()} matches {highlight &&
      (filter || missingOnly || query.trim())
        ? '· Purple rings on street'
        : ''}
      {#if data.size}
        <span class="columnUnits">
          {eth ? (base != null ? 'Est. gas price' : 'Gas price') : 'Fee rate'} ({unit(
            chain,
          )})<small>
            Value ({chain.toUpperCase()})
          </small>
        </span>
      {/if}
    </div>
    <div class="surfaceSheet">
      {#each matches
        .slice(0, limit)
        .map((key) => ({ key, row: data.get(key) })) as { key, row } (key)}
        <button
          class="txid edgeRow"
          onclick={() => inspect(key)}
          onpointerenter={() => trace(key)}
          onpointerleave={() => trace('')}
          onfocus={() => trace(key)}
          onblur={() => trace('')}
        >
          <span>
            {watch.includes(key) ? '★ ' : ''}{row && eth ? describe(row, $registry) : short(key)}
            {#if row && chain === 'bch'}<small>{cashName(row.activity)}</small>{/if}
            {#if row && eth}<small>
                {short(key)}{#if row.estimatedGas}
                  · {row.estimatedGas.toLocaleString()} est. gas{/if}
              </small>{/if}
          </span>
          {#if row}<span>
              {rate(price(row))}
              <small title={amount(row.amount, chain)}>
                {row.rounded ? '≈ ' : ''}{compact(row, false)}
              </small>
            </span>{:else}↗{/if}
        </button>
      {/each}
      {#if !matches.length}<p>No matching transactions</p>{/if}
      {#if matches.length > limit}<button onclick={() => (limit += 60)}>Show more</button>{/if}
    </div>
  {/if}
</aside>

<style>
  .modes {
    margin-bottom: 10px;
  }
  h3 {
    font-size: 17px;
    font-weight: 625;
  }
  .surfaceSheet p {
    color: var(--muted);
    padding-top: 6px;
  }
  .surfaceSheet .txid b {
    color: var(--link);
    font-weight: 550;
  }
  input.findRider {
    width: 100%;
    margin-bottom: 10px;
    height: 34px;
    font-size: 13px;
  }

  .poolDrawer {
    height: 100%;
    padding: 12px;
    overflow: auto;
    font: 13px/1.5 system-ui;
    font-variant-numeric: tabular-nums;
  }
  .found {
    background: var(--primary);
    color: var(--on-primary);
    margin: 0 6px 8px 0;
  }

  .heading,
  .headline,
  .tools,
  .txid {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .heading {
    min-height: 30px;
  }
  .meta,
  .metrics,
  .txid small {
    font-size: 12px;
    color: var(--muted);
    letter-spacing: 0;
    line-height: 1.6;
  }
  .columnUnits {
    text-align: right;
    margin-left: auto;
  }
  .columnUnits small {
    display: block;
    font-size: inherit;
  }
  .meta.columns {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .meta {
    margin: 4px 0 10px;
  }
  .headline {
    margin-top: 18px;
  }
  .mapped {
    padding: 10px 12px;
    container-type: size;
  }
  .mapped .headline {
    margin-top: 4px;
  }
  .mapped .meta {
    margin: 0 0 6px;
  }
  .mapped progress {
    margin: 6px 0;
  }
  .mapped .modes {
    margin-bottom: 7px;
  }
  .mapped .findRider {
    margin-bottom: 6px;
  }
  .headline b,
  .sub,
  .groups b {
    color: var(--link);
  }
  .sub {
    font-size: 12px;
    padding: 6px 9px;
  }
  progress {
    --accent: var(--primary);
    height: 8px;
    margin: 8px 0 12px;
    accent-color: var(--primary);
  }
  .metrics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    padding: 12px;
    background: var(--subtle);
    border-radius: 12px;
  }
  .metrics strong {
    display: block;
    color: var(--ink);
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  .groups {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin: 12px 0;
  }
  .groups button {
    font-size: 12px;
    padding: 7px 9px;
  }
  .compare small {
    display: block;
    color: inherit;
    font-weight: 400;
    letter-spacing: 0;
    margin-top: 4px;
  }
  .compare {
    width: 100%;
    font-size: 13px;
    margin-top: 10px;
  }
  .tools {
    margin-top: 12px;
  }
  input,
  select {
    min-width: 0;
    padding: 9px;
    font: inherit;
    height: 36px;
    border: 1px solid var(--edge);
    background: var(--paper);
    color: var(--ink);
    border-radius: 8px;
  }
  input {
    flex: 1;
  }
  .txid {
    width: 100%;
    text-align: left;
    font-size: 13px;
    background: transparent;
    font-weight: 500;
    padding: 10px 0;
    border-radius: 0;
    border-bottom: 1px solid var(--rule);
  }
  .txid:hover {
    background: var(--selected);
  }
  .txid span {
    overflow-wrap: anywhere;
  }
  .txid span:last-child {
    text-align: right;
  }
  .txid small {
    display: block;
    font-weight: 400;
  }
  p {
    margin-bottom: 9px;
  }
</style>
