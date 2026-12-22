<script lang="ts">
  import { cashName } from './venues.mjs'
  import type { Chain } from './features'
  import type { Pool } from './mempool'
  import { rate, unit, amount, type Block, type Transaction } from './live'
  import { describe, registry } from './contracts'
  import { groups } from './blockTools.mjs'

  let {
    chain,
    pool,
    block,
    forecast = false,
    inspect,
  }: {
    forecast?: boolean
    chain: Chain
    pool: Pool | null
    block: Block
    inspect: (id: string, b?: Block) => void
  } = $props()
  let confirmed = $state(false),
    query = $state(''),
    category = $state(''),
    sort = $state('Feed order'),
    limit = $state(40)
  const privateTransfers = $derived(String(chain) === 'xmr')
  const pending = $derived(!confirmed && !!pool && (privateTransfers || !!pool.ids.length))
  const live = $derived({
    rows: pending ? pool!.rows : block.rows,
    block,
    pending,
    ids: pending ? pool!.ids : [],
  })
  let frozen = $state.raw<typeof live>()
  const snapshot = $derived(frozen ?? live)
  const rows = $derived(snapshot.rows)
  const idsOnly = $derived(snapshot.pending && !rows.length)
  const ids = $derived(
    idsOnly ? snapshot.ids.filter((id) => id.includes(query.trim().toLowerCase())) : [],
  )
  const types = $derived(privateTransfers ? [] : groups(chain, rows))
  const label = (t: Transaction) =>
    privateTransfers
      ? 'Private transfer'
      : chain === 'eth'
        ? describe(t, $registry)
        : !snapshot.pending && rows[0] === t
          ? 'Coinbase'
          : chain === 'bch'
            ? cashName(t.activity)
            : t.activity || 'Transfer'
  const size = (t: Transaction) => t.used ?? t.vsize ?? t.gas ?? 0
  const matches = $derived.by(() => {
    const filter = types.find((t) => t.label === category)
    const q = query.trim().toLowerCase()
    const list = rows.filter(
      (t) =>
        (!category || filter?.ids.has(t.id)) &&
        (!q ||
          [t.id, t.from, t.to, t.selector, t.execution, label(t)].some((v) =>
            v?.toLowerCase().includes(q),
          )),
    )
    if (sort === 'Highest fee rate') list.sort((a, b) => b.fee - a.fee)
    if (sort === 'Lowest fee rate') list.sort((a, b) => a.fee - b.fee)
    if (sort === 'Largest size') list.sort((a, b) => size(b) - size(a))
    if (sort === 'Newest') list.sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0))
    return list
  })
  function select(value: boolean) {
    confirmed = value
    category = ''
    limit = 40
    sort = 'Feed order'
    frozen = undefined
  }
</script>

<section class="surfaceSheet">
  <div class="controlTabs">
    {#if pool && (privateTransfers || pool.ids.length)}<button
        aria-pressed={pending}
        onclick={() => select(false)}
      >
        Pending
      </button>{/if}
    <button aria-pressed={!pending} onclick={() => select(true)}>
      Block #{snapshot.block.height.toLocaleString()}
    </button>
  </div>
  <input
    type="search"
    aria-label="Filter transactions"
    placeholder={idsOnly || privateTransfers
      ? 'Transaction hash'
      : chain === 'eth'
        ? 'Hash, address, project or method'
        : 'Hash or activity'}
    bind:value={query}
    oninput={() => (limit = 40)}
  />
  {#if !idsOnly}<div class="options">
      {#if !privateTransfers}<select
          aria-label="Transaction type"
          bind:value={category}
          onchange={() => (limit = 40)}
        >
          <option value="">All types</option>
          {#each types as type}<option value={type.label}>
              {type.label} ({type.ids.size})
            </option>{/each}
          {#if category && !types.some((t) => t.label === category)}<option value={category}>
              {category} (0)
            </option>{/if}
        </select>{/if}
      <select aria-label="Sort transactions" bind:value={sort}>
        <option value="Feed order">
          {forecast ? 'Fee order' : pending ? 'Feed order' : 'Block order'}
        </option>
        {#if pending && rows.some((t) => t.seen)}<option>Newest</option>{/if}
        <option>Highest fee rate</option><option>Lowest fee rate</option><option>
          Largest size
        </option>
      </select>
    </div>{/if}
  <h3 class="sectionTitle">
    {(idsOnly ? ids : matches).length.toLocaleString()} of {(idsOnly
      ? snapshot.ids
      : rows
    ).length.toLocaleString()}
    <small>
      {frozen ? 'Paused · hover' : snapshot.pending || forecast ? 'Pending' : 'Confirmed'}
    </small>
  </h3>
  {#if idsOnly}<p>
      Only hashes are available. Open a transaction for details.
    </p>{:else if pending && pool && rows.length < pool.ids.length}<p>
      Filtering loaded details for {rows.length.toLocaleString()} of {pool.ids.length.toLocaleString()}
      pending IDs.
    </p>{/if}
  <div
    role="group"
    aria-label="Transaction results"
    onpointerenter={(e) => {
      if (e.pointerType === 'mouse') frozen = live
    }}
    onpointerleave={() => (frozen = undefined)}
  >
    {#if idsOnly}
      {#each ids.slice(0, limit) as id (id)}
        <button class="tx edgeRow" title={id} onclick={() => inspect(id)}>
          <b>{id.slice(0, 12)}…{id.slice(-6)}</b><span>Details ↗</span>
        </button>
      {:else}<p>No matching transactions.</p>{/each}
    {:else}
      {#each matches.slice(0, limit) as t (t.id)}
        <button
          class="tx edgeRow"
          title={t.id}
          onclick={() => inspect(t.id, snapshot.pending ? undefined : snapshot.block)}
        >
          <span><b>{t.id.slice(0, 9)}…{t.id.slice(-5)}</b><small>{label(t)}</small></span>
          <span>
            <strong>{Number.isFinite(t.fee) ? rate(t.fee) + ' ' + unit(chain) : '—'}</strong><small>
              {privateTransfers
                ? t.size.toLocaleString() + ' B'
                : t.amount
                  ? amount(t.amount, chain)
                  : '—'}
            </small>
          </span>
        </button>
      {:else}<p>No matching transactions.</p>{/each}
    {/if}
    {#if (idsOnly ? ids : matches).length > limit}<button
        class="more"
        onclick={() => (limit += 40)}
      >
        Show more
      </button>{/if}
  </div>
</section>

<style>
  input,
  select {
    font: inherit;
    font-size: 12px;
    width: 100%;
    min-width: 0;
    border: 1px solid var(--rule);
    border-radius: 7px;
    background: var(--paper);
    color: var(--ink);
    padding: 8px;
  }
  .options,
  .tx {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
    margin: 7px 0;
  }
  .tx {
    width: 100%;
    text-align: left;
    background: transparent;
    color: var(--ink);
    padding: 9px 3px;
    border-top: 1px solid var(--rule);
    border-radius: 0;
    font-size: 12px;
    margin: 0;
  }
  .tx:hover {
    background: var(--selected);
  }
  span {
    min-width: 0;
  }
  span:last-child {
    text-align: right;
  }
  b,
  strong,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  b,
  .more {
    color: var(--link);
  }
  small,
  p {
    color: var(--muted);
    font-size: 11px;
    margin-top: 4px;
  }
  .more {
    width: 100%;
    padding: 8px;
  }
</style>
