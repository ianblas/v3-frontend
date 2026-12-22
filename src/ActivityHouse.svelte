<script lang="ts">
  import { venues } from './venues.mjs'
  import type { Pool } from './mempool'
  import { short, rate, unit, type Block } from './live'
  let {
    chain,
    id,
    pool,
    history,
    pending,
    confirmed,
  }: {
    chain: 'btc' | 'ltc' | 'bch'
    id: string
    pool: Pool | null
    history: Block[]
    pending: (id: string) => void
    confirmed: (block: Block, id: string) => void
  } = $props()
  const venue = $derived(venues[chain].find((v) => v.id === id)!)
  const waiting = $derived(pool?.rows.filter((t) => t.activity === id) ?? [])
  const included = $derived(
    history.flatMap((block) =>
      block.rows.filter((t) => t.activity === id).map((tx) => ({ block, tx })),
    ),
  )
  let recent = $state<boolean>(),
    limit = $state(30)
  const showRecent = $derived(recent ?? !pool?.rows.length)
</script>

<div class="activityHouse">
  <div class="surfaceSheet">
    <div class="identity">
      <span>{venue.icon}</span>
      <div>
        <small>{chain.toUpperCase()} · {chain !== 'ltc' ? 'Activity' : 'Data source'}</small>
        <h2>{chain !== 'ltc' ? venue.name : 'Litecoin Space'}</h2>
      </div>
    </div>
    <p>{venue.note}</p>
    {#if 'site' in venue && typeof venue.site === 'string'}<a
        href={venue.site}
        rel="noopener noreferrer"
        target="_blank"
      >
        {venue.name} ↗
      </a>{/if}
  </div>
  {#if chain === 'ltc'}
    <div class="surfaceSheet">
      <button class="row edgeRow" disabled={!pool} onclick={() => pending('')}>
        Explore mempool <b>{pool?.ids.length.toLocaleString() ?? 'Unavailable'} →</b>
      </button>
      {#each history as block}<button class="row edgeRow" onclick={() => confirmed(block, '')}>
          #{block.height.toLocaleString()} <b>{block.rows.length} transactions →</b>
        </button>{/each}
    </div>
  {:else}
    <div class="filters controlTabs">
      <button aria-pressed={!showRecent} onclick={() => (recent = false)}>
        Pending · {pool?.rows.length ? waiting.length : '—'}
      </button>
      <button aria-pressed={showRecent} onclick={() => (recent = true)}>
        Confirmed · {included.length}
      </button>
    </div>
    <div class="surfaceSheet">
      {#if showRecent}
        <p>Matches from {history.length} observed blocks.</p>
        {#each included.slice(0, limit) as { block, tx }}<button
            class="row edgeRow"
            onclick={() => confirmed(block, tx.id)}
          >
            {short(tx.id)} <b>#{block.height.toLocaleString()}</b>
          </button>
        {:else}<p>No matching transactions in recent blocks.</p>{/each}
      {:else}
        <p>
          {#if chain === 'bch'}
            Each transaction uses one doorway. The first recognized pool or contract spend takes
            priority over token categories and data markers.
          {:else}Activity uses pending transactions with known details. Each match has one category,
            with inscriptions first, then OP_RETURN, then Taproot.{/if}
        </p>
        {#each waiting.slice(0, limit) as tx}<button
            class="row edgeRow"
            onclick={() => pending(tx.id)}
          >
            {short(tx.id)} <b>{rate(tx.fee)} {unit(chain)}</b>
          </button>
        {:else}<p>
            {pool?.rows.length
              ? 'No matches in the available data.'
              : 'Waiting for pending transaction details.'}
          </p>{/each}
      {/if}
      {#if limit < (showRecent ? included.length : waiting.length)}<button
          onclick={() => (limit += 50)}
        >
          Show more
        </button>{/if}
    </div>
  {/if}
</div>

<style>
  .activityHouse {
    height: 100%;
    overflow: auto;
    padding: 12px;
  }
  .identity,
  .filters,
  .row {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .identity span {
    background: var(--selected);
    color: var(--link);
    border-radius: 12px;
    padding: 10px;
    font-size: 22px;
  }
  p {
    margin: 8px 0;
  }
  p,
  small {
    font-size: 13px;
    color: var(--muted);
  }
  button {
    font-size: 13px;
  }
  .filters {
    margin-top: 10px;
    gap: 6px;
  }
  .identity {
    padding: 8px 0;
  }
  .identity h2 {
    font-size: 17px;
    letter-spacing: -0.25px;
  }
  .surfaceSheet .row {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .surfaceSheet .row:last-child {
    border-bottom: none;
  }
  .row {
    width: 100%;
    justify-content: space-between;
    background: none;
    border-bottom: 1px solid var(--rule);
    border-radius: 0;
    padding: 12px 0;
  }
  .row:hover {
    background: var(--selected);
  }
  b {
    color: var(--link);
  }
</style>
