<script lang="ts">
  import { explorer } from './explorerPreference.mjs'
  import { projectInfo, projectAddress, uniqueCalls } from './venues.mjs'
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
  const project = $derived($registry[address] && projectInfo(address))
  const grouped = $derived(project?.contracts.length > 1)
  const waiting = $derived(
    Array.from(uniqueCalls(pool?.rows ?? [])).filter(
      (t) => projectAddress(t.to) === (project?.address ?? address),
    ),
  )
  const included = $derived(
    history.flatMap((block) =>
      Array.from(uniqueCalls(block.rows))
        .filter((t) => projectAddress(t.to) === (project?.address ?? address))
        .map((tx) => ({ block, tx })),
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
        <h3>{project?.name ?? contract.name}</h3>
      </div>
    </div>
    {#if project}
      <p>{project.note}</p>
      {#if project.site}<a href={project.site} target="_blank" rel="noopener noreferrer">
          {new URL(project.site).hostname} ↗
        </a>{/if}
    {/if}
    {#if grouped}
      <details>
        <summary>{project.contracts.length} Ethereum contracts</summary>
        {#each project.contracts as member}
          <div class="member">
            <b>{member.name}</b>
            <a href={$explorer('eth', 'address', member.address)} target="_blank" rel="noreferrer">
              {member.address} ↗
            </a>
            <ShareButton chain="eth" id={member.address} kind="address" />
          </div>
        {/each}
      </details>
    {:else}
      <a href={$explorer('eth', 'address', address)} target="_blank" rel="noreferrer">
        {address} ↗
      </a>
    {/if}
    <div class="actions">
      {#if !grouped}<ShareButton chain="eth" id={address} kind="address" />{/if}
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
            #{block.height.toLocaleString()}<small>{tx.execution || 'Confirmed'}</small>
          </span>
        </button>
      {:else}<p>No direct calls in recent blocks.</p>{/each}
    {:else if pool}
      <p>Direct calls · {new Date(pool.at).toLocaleTimeString()} · Reported gas price</p>
      {#each waiting.slice(0, limit) as tx (tx.id)}
        <button class="row edgeRow" onclick={() => pending(tx.id)}>
          <span>{describe(tx, $registry)}<small>{short(tx.id)}</small></span>{rate(tx.fee)} gwei
        </button>
      {:else}<p>No pending calls to {project?.name ?? contract.name} right now.</p>{/each}
    {:else}<p>Pending data unavailable. Check confirmed activity.</p>{/if}
    {#if limit < (showRecent ? included.length : waiting.length)}<button
        onclick={() => (limit += 50)}
      >
        Show more
      </button>{/if}
  </div>
</div>

<style>
  summary {
    cursor: pointer;
    padding: 10px 0;
  }
  .member {
    padding: 10px 0;
    border-top: 1px solid var(--rule);
  }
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
