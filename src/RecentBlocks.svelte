<script module lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
  import type { Chain } from './features'
  import { fetchBlock, type Block } from './live'
  // The menu, detached charts and confirmed street share backfill requests.
  const inflight = new Map<string, Promise<Block>>()
  function previous(chain: Chain, id: string) {
    const key = chain + ':' + id
    const pending = inflight.get(key)
    if (pending) return pending
    const request = fetchBlock(chain, id).finally(() => inflight.delete(key))
    inflight.set(key, request)
    return request
  }
  export const cache: Record<Chain, Map<string, Block>> = {
    eth: new SvelteMap<string, Block>(),
    btc: new SvelteMap<string, Block>(),
    ltc: new SvelteMap<string, Block>(),
    bch: new SvelteMap<string, Block>(),
  }
</script>

<script lang="ts">
  import { clock } from './clock.mjs'
  import { hashFor } from './search.mjs'
  import { linkedBlocks, blockAge } from './recentBlocks.mjs'
  let {
    chain,
    recent,
    openBlock,
    blockHref,
    chart = false,
  }: {
    chain: Chain
    recent: Block[]
    chart?: boolean
    openBlock: (b: Block) => void
    blockHref?: (b: Block) => string
  } = $props()
  let limit = $state(4)
  let failed = $state('')
  const observedOnly = $derived(String(chain) === 'xmr')
  const rows = $derived<Block[]>(
    observedOnly ? recent.slice(0, limit) : linkedBlocks(recent, cache[chain], chart ? 12 : limit),
  )
  const tail = $derived(rows.at(-1))
  const missing = $derived(
    !observedOnly &&
      tail &&
      tail.height > 0 &&
      rows.length < (chart ? 12 : limit) &&
      hashFor(chain, tail.parent) === tail.parent
      ? tail.parent
      : '',
  )
  $effect(() => {
    if (!missing || failed === missing || !tail) return
    const stop = new AbortController()
    const id = missing,
      height = tail.height - 1,
      store = cache[chain]
    previous(chain, id)
      .then((b) => {
        if (stop.signal.aborted) return
        if (b.height !== height) throw Error()
        store.set(id, b)
        if (store.size > 12) store.delete(store.keys().next().value!)
      })
      .catch(() => {
        if (!stop.signal.aborted) failed = id
      })
    return () => stop.abort()
  })
</script>

<div class="recent">
  <div class="sectionTitle">
    <h3>Recent blocks</h3>
    {#if limit > 4 || (observedOnly ? recent.length > 4 : tail && tail.height > 0 && !missing)}
      <button aria-expanded={limit > 4} onclick={() => (limit = limit > 4 ? 4 : 8)}>
        {limit > 4 ? 'Show less ↑' : 'View more ↓'}
      </button>
    {/if}
  </div>
  {#each rows as b, i (b.id)}
    {#snippet row()}
      <span class={{ dot: true, latest: i === 0 }}></span>
      <strong>#{b.height.toLocaleString('en-US')}</strong>
      <span>{b.rows.length.toLocaleString()} tx</span>
      <time datetime={new Date(b.timestamp * 1000).toISOString()}>
        {blockAge(b.timestamp, $clock)}
      </time>
    {/snippet}
    {const title = $derived(new Date(b.timestamp * 1000).toLocaleString())}
    {#if blockHref}
      <a class="block edgeRow" {title} href={blockHref(b)}>{@render row()}</a>
    {:else}
      <button class="block edgeRow" {title} onclick={() => openBlock(b)}>{@render row()}</button>
    {/if}
  {/each}
  {#if observedOnly && recent.length < 12}<p>Showing blocks observed this session.</p>{/if}
  {#if missing}
    {#if failed === missing}
      <button class="retry" onclick={() => (failed = '')}>Older block unavailable · Retry</button>
    {:else}
      <p role="status">Loading earlier blocks…</p>
    {/if}
  {:else if limit > 4 && tail && tail.height > 0 && rows.length < (observedOnly ? recent.length : 12)}
    <button onclick={() => (limit = Math.min(12, rows.length + 4))}>Load older blocks ↓</button>
  {/if}
</div>

<style>
  .recent {
    font-variant-numeric: tabular-nums;
  }
  h3 {
    font: inherit;
  }
  button,
  p {
    color: var(--link);
    background: transparent;
    font-size: 12px;
    font-weight: 500;
    padding: 0;
  }
  button:hover {
    text-decoration: underline;
  }
  .block:hover {
    text-decoration: none;
    background: var(--subtle);
  }
  .recent > button:not(.block),
  p {
    padding-block: 5px;
  }
  .block {
    text-decoration: none;
    font-size: 12px;
    height: 36px;
    display: grid;
    width: 100%;
    grid-template-columns: 9px 1.4fr 1fr 1fr;
    gap: 6px;
    align-items: center;
    color: var(--muted);
    text-align: right;
    font-weight: 500;
    white-space: nowrap;
    padding: 8px 0;
    border-top: 1px solid var(--rule);
    border-radius: 0;
  }
  .block strong {
    color: var(--link);
    font-weight: 550;
    text-align: left;
    font-size: 13px;
  }

  .dot {
    width: 8px;
    height: 8px;
    border: 1.5px solid var(--edge);
    border-radius: 50%;
  }
  .latest {
    border-color: var(--primary);
    background: var(--primary);
  }
  time,
  p {
    color: var(--muted);
  }
  .retry {
    color: var(--warn);
  }
</style>
