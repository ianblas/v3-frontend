<script lang="ts">
  import { projectInfo, projectAddress } from './venues.mjs'
  import ProjectLogo from './ProjectLogo.svelte'
  import { registry } from './contracts'
  import type { Block } from './live'
  import { short } from './live'
  import type { Pool } from './mempool'
  import { directCounts, projectType } from './market.mjs'
  let {
    pool,
    head,
    following,
    inspect,
  }: {
    pool: Pool | null
    head: Block | null
    following: string[]
    inspect: (address: string) => void
  } = $props()
  let category = $state('All')
  let query = $state(''),
    limit = $state(40)
  const counts = $derived.by(() => {
    void $registry
    return directCounts((pool ?? head)?.rows ?? [])
  })
  const all = $derived(
    Object.entries($registry)
      .filter(([id]) => projectAddress(id) === id)
      .map(([id, c]) => ({
        id,
        ...c,
        name: projectInfo(id)?.name ?? c.name,
        follow: following.some(value => projectAddress(value) === id),
        count: counts.get(id) ?? 0,
      }))
      .sort(
        (a, b) =>
          Number(b.follow) - Number(a.follow) || b.count - a.count || a.name.localeCompare(b.name),
      ),
  )
  const found = $derived(
    all.filter(
      (c) =>
        (category === 'All' || projectType(c) === category) &&
        [
          c.id,
          c.name,
          c.house,
          c.category,
          projectType(c),
          c.source,
          projectInfo(c.id)
            ?.contracts.map((m: { name: string; address: string }) => m.name + ' ' + m.address)
            .join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ),
  )
</script>

<div class="directory">
  <input
    type="search"
    placeholder="Search projects, tokens or addresses"
    aria-label="Search projects"
    bind:value={query}
    oninput={() => (limit = 40)}
  />
  <nav class="controlTabs" aria-label="Project categories">
    {#each ['All', 'NFTs', 'Tokens', 'Contracts'] as label}
      <button
        aria-pressed={category === label}
        onclick={() => {
          category = label
          limit = 40
        }}
      >
        {label}
      </button>
    {/each}
  </nav>
  <p>
    Follow a project to prioritize it on the street. Counts show direct calls. On-chain names are
    unverified.
  </p>
  <div class="surfaceSheet">
    <div class="totals">
      <b>{found.length} projects</b><b>{pool ? 'Pending' : 'Latest block'}</b>
    </div>
    {#each found.slice(0, limit) as c (c.id)}
      <button class="edgeRow" onclick={() => inspect(c.id)} title={c.id}>
        <ProjectLogo address={c.id} /><span>
          {c.follow ? '★ ' : ''}{c.name}<small>{c.category} · {short(c.id)}</small>
        </span><b>
          {c.count.toLocaleString()} →
        </b>
      </button>
    {:else}<p>No matching addresses in this registry.</p>{/each}
    {#if found.length > limit}<button class="edgeRow" onclick={() => (limit += 80)}>
        Show more
      </button>{/if}
  </div>
</div>

<style>
  .directory {
    height: 100%;
    overflow: auto;
    padding: 12px;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    padding: 9px;
    font-size: 13px;
    border: 1px solid var(--rule);
    background: var(--paper);
    color: var(--ink);
    border-radius: 10px;
  }
  p,
  small {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.5;
  }
  small {
    display: block;
    font-weight: 400;
  }
  .totals,
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .totals {
    font-size: 12px;
    color: var(--muted);
    padding: 8px 0;
    border-bottom: 1px solid var(--rule);
  }
  button {
    text-align: left;
    width: 100%;
    border-radius: 0;
    background: transparent;
    border-bottom: 1px solid var(--rule);
    padding: 10px 0;
    font-size: 13px;
    font-weight: 500;
  }
  button:hover {
    background: var(--selected);
  }
  button b {
    margin-left: auto;
    color: var(--link);
    white-space: nowrap;
  }
  p {
    margin: 10px 0;
  }
  nav {
    display: flex;
    margin-top: 12px;
    gap: 3px;
  }
  nav.controlTabs button {
    width: auto;
    font-size: 12px;
    border-radius: 7px;
    padding: 8px;
    justify-content: center;
    flex: 1;
  }
  button span {
    overflow-wrap: anywhere;
    min-width: 0;
  }
</style>
