<script lang="ts">
  import type { Running } from './sdk'
  import { onMount } from 'svelte'
  import type { Network } from './types'
  import { head, type networkBlock } from './feeds.mjs'
  import { busMap } from '../busMap.mjs'
  import { short } from '../live'
  import RiderSprite from '../RiderSprite.svelte'
  let { network, adapter }: { network: Network; adapter?: Running } = $props()
  type Head = ReturnType<typeof networkBlock>
  let blocks = $state.raw<Head[]>([])
  let pinned = $state.raw<Head>()
  let selected = $state('')
  let message = $state('Connecting…')
  const block = $derived(pinned ?? blocks[0])
  const cells = $derived(
    block
      ? busMap(
          block.rows.map((r: { id: string }) => r.id),
          new Map(block.rows.map((r: { id: string }) => [r.id, r])),
          false,
          (r: { fee?: number }) => r.fee ?? 0,
          false,
          'block',
          2,
        )
      : [],
  )
  const tx = $derived(cells.find((c: { id: string }) => c.id === selected))
  function select(b?: Head) {
    pinned = b
    selected = ''
  }
  function pick(id: string) {
    pinned = block
    selected = id
  }
  onMount(() => {
    const controller = new AbortController()
    let timer = 0
    async function poll() {
      try {
        const b = await head(network, controller.signal, adapter)
        if (controller.signal.aborted) return
        if (blocks[0]?.id !== b.id)
          blocks = [b, ...blocks.filter((x) => x.height < b.height)].slice(0, 8)
        message = 'Latest observed'
      } catch {
        message = 'Feed unavailable · retrying'
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 6500)
    }
    void poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  })
  function draw(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 1000, 500)
    for (const c of cells) {
      ctx.fillStyle = c.id === selected ? '#fff' : network.color
      ctx.globalAlpha = c.id === selected ? 1 : 0.5 + 0.5 * c.level
      ctx.fillRect(c.x * 1000, c.y * 500, Math.max(1, c.w * 1000 - 2), Math.max(1, c.h * 500 - 2))
    }
  }
</script>

<div class="board">
  <b>{network.symbol.toUpperCase()} · {network.name}</b>
  <p>{message} · {network.relay}</p>
  {#if block}
    <div class="blocks">
      <button aria-pressed={!pinned} onclick={() => select()}>Latest</button>
      {#each blocks as b}<button aria-pressed={pinned?.id === b.id} onclick={() => select(b)}>
          #{b.height}
        </button>{/each}
    </div>
    <h3>Block #{block.height} · {cells.length.toLocaleString()} txs</h3>
    <p>{block.id}</p>
    {#if cells.length}
      <button
        class="map"
        aria-label="Select a transaction from the block map"
        onclick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const x = (e.clientX - rect.left) / rect.width,
            y = (e.clientY - rect.top) / rect.height
          const c =
            e.detail === 0
              ? cells[0]
              : cells.find(
                  (c: { x: number; y: number; w: number; h: number }) =>
                    x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h,
                )
          if (c) pick(c.id)
        }}
      >
        <canvas width="1000" height="500" {@attach draw}></canvas>
      </button>
      <p>Block order · larger tiles use more space · brighter tiles have higher fees</p>
      <select
        aria-label="Transaction"
        value={selected}
        onchange={(e) => pick(e.currentTarget.value)}
      >
        <option disabled value="">Inspect a transaction</option>
        {#each cells as c}<option value={c.id}>{c.index + 1} · {short(c.id)}</option>{/each}
      </select>
      {#if tx}
        <div class="inspect">
          <div><RiderSprite id={tx.id} /></div>
          <div>
            <b>Transaction {tx.index + 1}</b>
            <p>{tx.id}</p>
            Weight {tx.size} · Fee rate {block.rows[tx.index].fee ?? 'unavailable'}
            <small>(provider units)</small>
          </div>
        </div>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .board {
    padding: 16px;
    overflow: auto;
    height: 100%;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  p {
    font-size: 12px;
    color: var(--muted);
    margin: 6px 0 14px;
  }
  .blocks {
    display: flex;
    gap: 4px;
    overflow: auto;
  }
  button,
  select {
    font-size: 13px;
    padding: 7px;
    color: var(--ink);
    border-radius: 6px;
  }
  button[aria-pressed='true'] {
    color: var(--primary);
    background: var(--good-bg);
  }
  .map,
  canvas,
  select {
    width: 100%;
    display: block;
  }
  .map {
    padding: 0;
    background: #131e2c;
    overflow: hidden;
  }
  .inspect {
    display: grid;
    grid-template-columns: 68px 1fr;
    gap: 10px;
    align-items: center;
    margin-top: 16px;
  }
</style>
