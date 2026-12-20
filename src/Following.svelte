<script lang="ts">
  import { short, type Block } from './live'
  import { labels } from './contracts'
  import type { Chain } from './features'
  import type { Pool } from './mempool'
  import { receiptsFor, watchItems } from './following.mjs'
  let {
    chain,
    shown,
    keyFor,
    minimize,
    aliases,
    recovered,
    ids,
    pool,
    buses,
    blocks,
    front,
    minimized,
    inspect,
    remove,
    locate,
  }: {
    shown: Set<string>
    keyFor: (id: string) => string
    minimize: (key: string) => void
    aliases: Record<string, string>
    recovered: Record<string, { height: number; hash: string }>
    chain: Chain
    ids: string[]
    pool: Pool | null
    buses: { count: number; ids?: string[] }[]
    blocks: Block[]
    front?: string
    minimized: string[]
    inspect: (id: string, b: Block | undefined, status: string) => void
    remove: (id: string) => void
    locate: (id: string) => void
  } = $props()
  function saved(c: Chain) {
    try {
      return JSON.parse(localStorage.getItem('lab-included-' + c) || '{}') || {}
    } catch {
      return {}
    }
  }
  let previous: Record<string, { height: number; hash: string }> | undefined
  const receipts = $derived.by(() => {
    const base = { ...(previous ?? saved(chain)) }
    for (const id of ids) if (recovered[keyFor(id)]) base[id] = recovered[keyFor(id)]
    const result = receiptsFor(ids, blocks, base)
    return result
  })
  $effect(() => {
    previous = receipts
    try {
      localStorage.setItem('lab-included-' + chain, JSON.stringify(receipts))
    } catch {}
  })
  const items = $derived(watchItems(ids, pool, buses, blocks, receipts))
</script>

{#each items.filter((item: { id: string }) => shown.has(keyFor(item.id))) as item (item.id)}
  <div
    class={{
      pin: true,
      included: !!item.block,
      parked: minimized.includes(keyFor(item.id)),
      active: front === keyFor(item.id),
    }}
  >
    <button
      class="remove"
      title="Unfollow"
      aria-label={'Unfollow ' + item.id}
      onclick={() => remove(item.id)}
    >
      ★
    </button>
    <button
      class="detail"
      title={item.id}
      aria-pressed={front === keyFor(item.id)}
      onclick={() =>
        front === keyFor(item.id)
          ? minimize(keyFor(item.id))
          : inspect(item.id, item.block, item.status)}
    >
      <img src={'/art/' + chain + '.png'} alt={chain.toUpperCase()} />
      <span>
        <b>{aliases[keyFor(item.id)] || $labels[item.id] || short(item.id)}</b><small>
          {item.status}
        </small>
      </span>
    </button>
    {#if item.pending}
      <button
        class="locate"
        title="Locate transaction"
        aria-label={'Locate ' + item.id}
        onclick={() => locate(item.id)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path
            d="M12 1v5m0 12v5M1 12h5m12 0h5"
          />
        </svg>
      </button>
    {/if}
  </div>
{/each}

<style>
  .pin,
  .detail,
  button {
    display: flex;
    align-items: center;
  }
  .pin {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 215px;
    border-radius: 10px;
    border: 1px solid var(--edge);
    background: var(--subtle);
  }
  .pin.included {
    border-color: var(--good);
  }
  .pin.active {
    background: var(--selected);
    border-color: var(--link);
  }
  .pin.parked {
    box-shadow: inset 0 -2px var(--link);
  }
  button {
    background: none;
    color: var(--ink);
    padding: 7px;
    font-size: 12px;
    text-decoration: none;
    cursor: pointer;
  }
  button:hover {
    background: var(--selected);
    border-radius: 9px;
  }
  .detail {
    min-width: 0;
    text-align: left;
    gap: 6px;
    padding: 2px 8px 2px 0;
    white-space: nowrap;
    line-height: 1.25;
  }
  .detail span,
  .detail b,
  small {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  img {
    width: 22px;
    height: 22px;
  }
  small {
    color: var(--warn);
    display: block;
    font-size: 11px;
    font-weight: 550;
  }
  .included small {
    color: var(--good);
  }
  .locate {
    color: var(--link);
    padding: 7px 8px 7px 3px;
  }
  .remove {
    font-size: 17px;
    color: var(--warn);
    padding: 6px 7px;
  }
</style>
