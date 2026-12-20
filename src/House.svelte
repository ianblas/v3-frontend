<script lang="ts">
  import { explorer } from './explorerPreference.mjs'
  import ShareButton from './ShareButton.svelte'
  import ProjectLogo from './ProjectLogo.svelte'
  import { registry, describe } from './contracts'
  import { type Block, short, rate } from './live'
  import type { Pool } from './mempool'
  let {
    address,
    pool,
    history,
    pending,
    confirmed,
    follow,
    toggle,
  }: {
    address: string
    pool: Pool | null
    history: Block[]
    pending: (id: string) => void
    confirmed: (b: Block, id: string) => void
    follow: boolean
    toggle: () => void
  } = $props()
  const contract = $derived(
    $registry[address] ?? {
      name: short(address),
      category: 'contract',
      house: undefined,
      source: 'Address',
    },
  )
  const waiting = $derived(pool?.rows.filter((t) => t.to?.toLowerCase() === address) ?? [])
  const included = $derived(
    history.flatMap((block) =>
      block.rows.filter((t) => t.to?.toLowerCase() === address).map((tx) => ({ block, tx })),
    ),
  )
  let limit = $state(30)
  let recent = $state<boolean>()
  const showRecent = $derived(recent ?? !pool)
</script>

<div class="house">
  <div class="surfaceSheet">
    <div class="identity">
      <ProjectLogo {address} size={44} />
      <div>
        <small>Ethereum · {contract.category} · {contract.source}</small>
        <h3>{contract.name}</h3>
      </div>
    </div>
    <a href={$explorer('eth', 'address', address)} target="_blank" rel="noreferrer">{address} ↗</a>
    <div class="actions">
      <ShareButton chain="eth" id={address} kind="address" />
      <button aria-pressed={follow} onclick={toggle}>{follow ? '★ Following' : '☆ Follow'}</button>
    </div>
  </div>
  <div class="filters controlTabs">
    <button
      aria-pressed={!showRecent}
      onclick={() => {
        recent = false
        limit = 30
      }}
    >
      Pending · {pool ? waiting.length : '—'}
    </button>
    <button
      aria-pressed={showRecent}
      onclick={() => {
        recent = true
        limit = 30
      }}
    >
      Confirmed · {included.length}
    </button>
  </div>
  <div class="surfaceSheet">
    {#if showRecent}
      <p>Direct calls in {history.length} observed {history.length === 1 ? 'block' : 'blocks'}</p>
      {#each included.slice(0, limit) as { block, tx } (tx.id)}
        <button class="row edgeRow" onclick={() => confirmed(block, tx.id)}>
          <span>{describe(tx, $registry)}<small>{short(tx.id)}</small></span><span>
            #{block.height.toLocaleString()}<small>{tx.execution || 'Included'}</small>
          </span>
        </button>
      {:else}<p>No direct calls in recent blocks.</p>{/each}
    {:else if pool}
      <p>Direct calls · {new Date(pool.at).toLocaleTimeString()} · Reported gas price</p>
      {#each waiting.slice(0, limit) as tx (tx.id)}
        <button class="row edgeRow" onclick={() => pending(tx.id)}>
          <span>{describe(tx, $registry)}<small>{short(tx.id)}</small></span>{rate(tx.fee)} gwei
        </button>
      {:else}<p>No pending calls to {contract.name} right now.</p>{/each}
    {:else}<p>Pending data unavailable. Check confirmed activity.</p>{/if}
    {#if limit < (showRecent ? included.length : waiting.length)}<button
        onclick={() => (limit += 50)}
      >
        Show more
      </button>{/if}
  </div>
</div>

<style>
  .house {
    padding: 12px;
    height: 100%;
    overflow: auto;
  }
  .identity,
  .actions,
  .filters,
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .actions {
    flex-wrap: wrap;
    margin-bottom: 16px;
  }
  .identity {
    overflow-wrap: anywhere;
  }
  button {
    font-size: 13px;
    padding: 9px;
  }
  a {
    display: block;
    color: var(--link);
    overflow-wrap: anywhere;
    font: 12px/1.5 monospace;
    margin: 14px 0;
  }
  .filters {
    margin-top: 10px;
    gap: 6px;
  }
  .identity {
    padding: 8px 0;
  }
  .identity h3 {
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
    justify-content: space-between;
    text-align: left;
    width: 100%;
    border-bottom: 1px solid var(--rule);
    background: transparent;
    padding: 11px 0;
    border-radius: 0;
  }
  .row:hover {
    background: var(--selected);
  }
  .row span:last-child:not(:first-child) {
    text-align: right;
  }
  small,
  p {
    display: block;
    font-size: 12px;
    color: var(--muted);
  }
  p {
    margin: 14px 0;
  }
</style>
