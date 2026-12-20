<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte'
  import type { Rollup } from './features'
  import type { Theme } from './boulevardArt'
  import { short, rate, amount, type Block } from './live'
  import { observeCheckpoints, stops, type Reading } from './rollup'
  import { blockAge } from './recentBlocks.mjs'
  import ArbitrumPost from './ArbitrumPost.svelte'
  import RiderSprite from './RiderSprite.svelte'
  let {
    chain,
    picker,
    mirrored,
    reverse,
    theme,
    motion,
  }: {
    chain: Rollup
    picker: Snippet<[Block | null, string]>
    mirrored: boolean
    reverse: boolean
    theme: Theme
    motion: boolean
  } = $props()
  const name = $derived(chain === 'arb' ? 'Arbitrum One' : 'Base')
  const explorer = $derived(chain === 'arb' ? 'https://arbiscan.io/' : 'https://basescan.org/')
  let readings = $state.raw<Reading[]>(stops.map(() => ({ block: null, error: false })))
  let recent = $state.raw<Block[]>([])
  let now = $state(Date.now())
  let failed = $state(false)
  const platforms = $derived(stops.map((stop, i) => ({ stop, ...readings[i] })))
  const latest = $derived(readings[0].block)
  let chosen = $state.raw<Block | null>(null)
  let id = $state('')
  const atCheckpoint = $derived(
    platforms.filter((p) => !p.error && p.block?.id === chosen?.id).map((p) => p.stop.title),
  )
  const tx = $derived(chosen?.rows.find((r) => r.id === id))
  let dialog: HTMLDialogElement
  let shop = $state<{ name: string; address: string } | null>(null)
  function project(name: string, address: string) {
    inspect(null)
    shop = { name, address }
  }
  let query = $state('')
  const list = $derived(
    chosen?.rows.filter((t) =>
      [t.id, t.from, t.to].some((v) => v?.toLowerCase().includes(query.trim().toLowerCase())),
    ) ?? [],
  )
  function inspect(block: Block | null, hash = '') {
    shop = null
    chosen = block
    id = hash
    query = ''
    if (!dialog.open) dialog.showModal()
    tick().then(() => {
      dialog.scrollTop = 0
    })
  }
  onMount(() => {
    const timer = setInterval(() => (now = Date.now()), 1000)
    const stop = observeCheckpoints(chain, (i, value) => {
      readings = readings.map((v, j) => (i === j ? value : v))
      const b = value.block
      if (i === 0 && b && b.id !== recent[0]?.id)
        recent = [b, ...recent.filter((r) => r.height < b.height)].slice(0, 12)
    })
    return () => {
      stop()
      clearInterval(timer)
    }
  })
  function mount(host: HTMLElement) {
    const palette = theme
    let removed = false,
      dispose: (() => void) | undefined
    import('./rollupScene')
      .then(({ platforms }) =>
        platforms(
          host,
          chain,
          mirrored,
          palette,
          () => readings,
          () => motion,
          inspect,
        ),
      )
      .then((clean) => {
        if (removed) clean()
        else dispose = clean
      })
      .catch(() => {
        if (!removed) failed = true
      })
    return () => {
      removed = true
      dispose?.()
    }
  }
  function lag(block: Block) {
    if (!latest || readings[0].error || latest.height < block.height) return 'Updating…'
    const n = latest.height - block.height
    return n === 0 ? 'At latest height' : n.toLocaleString() + ' blocks behind'
  }
</script>

<div class={{ headData: true, reverse }}>
  {@render picker(latest, readings[0].error ? 'Retrying…' : 'Connecting…')}
  <div class="summary">
    <small>Ethereum L2</small><strong>
      {readings[0].error ? 'Stale' : latest ? latest.rows.length + ' tx' : 'Connecting…'}
    </strong>
  </div>
  <button class="data" onclick={() => inspect(null)} aria-label={name + ' data'}>
    Data <svg width="14" height="14" viewBox="0 0 16 16">
      <path d="M3 6l5 5 5-5" stroke="currentColor" fill="none" stroke-width="2" />
    </svg>
  </button>
</div>
<div class="corridor">
  {#if chain === 'arb'}
    <ArbitrumPost {readings} {recent} {inspect} {project} {mirrored} {motion} {now} />
  {:else}
    <div class={{ road: true, mirrored }}>
      <div class="scene" {@attach mount}></div>
      <div class="stops">
        {#each platforms as { stop, block, error }, i}
          <div class="platform" style:--signal={['#61ceff', '#ffca65', '#6bf4bc'][i]}>
            <button class="sign" title={stop.info} disabled={!block} onclick={() => inspect(block)}>
              <span class="stripe"><i></i>{stop.title}</span>
              <strong>
                {block
                  ? '#' + block.height.toLocaleString('en-US')
                  : error
                    ? 'Unavailable'
                    : 'Connecting…'}
              </strong>
              {#if block}<span>{block.rows.length} tx · {blockAge(block.timestamp, now)}</span>{/if}
              <small>
                {error
                  ? 'Feed interrupted · retrying'
                  : block
                    ? i
                      ? lag(block)
                      : 'Latest observed block'
                    : 'Checking RPC'}
              </small>
              {#if block}<span class="arrow">›</span>{/if}
            </button>
          </div>
        {/each}
      </div>
      {#if failed}<p class="failure">
          Street graphics unavailable. Choose a checkpoint to inspect its block.
        </p>{/if}
    </div>
  {/if}
</div>
<dialog bind:this={dialog} aria-label={name + ' explorer'}>
  <div class="top">
    <strong>{name} · {tx ? 'Transaction' : chosen ? 'Block' : 'Data'}</strong><button
      onclick={() => dialog.close()}
      aria-label="Close"
    >
      ×
    </button>
  </div>
  <div class="details">
    {#if shop}
      {const address = $derived(shop.address)}
      <h2>{shop.name}</h2>
      <a href={explorer + 'address/' + address} target="_blank" rel="noreferrer">{address} ↗</a>
      <p>
        Direct calls to this address in the last {recent.length} observed blocks. Intermediate blocks
        can be skipped.
      </p>
      {#each recent.flatMap((block) => block.rows
          .filter((row) => row.to?.toLowerCase() === address)
          .map((row) => ({ row, block }))) as { row, block }}
        <button class="row" onclick={() => inspect(block, row.id)}>
          {short(row.id)} <b>#{block.height.toLocaleString()} ›</b>
        </button>
      {:else}<p>No direct calls observed.</p>{/each}
    {:else if chosen}
      <button class="back" onclick={() => inspect(tx ? chosen : null)}>
        ‹ {tx ? 'Block #' + chosen.height.toLocaleString() : 'Checkpoints'}
      </button>
      <p class="current">
        {atCheckpoint.join(' · ') || 'Previously observed block'} · {blockAge(
          chosen.timestamp,
          now,
        )}
      </p>
      {#if tx}
        <div class="portrait"><RiderSprite id={tx.id} /></div>
        <a href={explorer + 'tx/' + tx.id} target="_blank" rel="noreferrer">{tx.id} ↗</a>
        <dl>
          {#each [['From', tx.from], ['To', tx.to]] as [key, address]}
            <dt>{key}</dt>
            <dd>
              {#if address}<a
                  href={explorer + 'address/' + address}
                  target="_blank"
                  rel="noreferrer"
                >
                  {address} ↗
                </a>{:else}—{/if}
            </dd>
          {/each}
          <dt>Value</dt>
          <dd>{amount(tx.amount, 'eth')}</dd>
          <dt>Gas limit</dt>
          <dd>{tx.gas?.toLocaleString()}</dd>
          <dt>Gas price</dt>
          <dd>{rate(tx.fee)} gwei</dd>
          <dt>Nonce</dt>
          <dd>{tx.nonce ?? 0}</dd>
        </dl>
      {:else}
        <h2>#{chosen.height.toLocaleString()}</h2>
        <a href={explorer + 'block/' + chosen.height} target="_blank" rel="noreferrer">
          {chosen.id} ↗
        </a>
        <p>
          {new Date(chosen.timestamp * 1000).toLocaleString()} · {chosen.used.toLocaleString()} gas used
        </p>
        <input
          type="search"
          aria-label="Filter block transactions"
          placeholder="Filter by hash or address"
          bind:value={query}
        />
        <h3>{list.length} transactions</h3>
        {#each list as row}
          <button class="row" onclick={() => inspect(chosen, row.id)}>
            <span>{short(row.id)}</span><b>{rate(row.fee)} gwei ›</b>
          </button>
        {/each}
      {/if}
    {:else}
      <h2>Ethereum settlement</h2>
      <p>
        Each stop shows a separate L2 block reported by {chain === 'arb'
          ? 'arb1.arbitrum.io'
          : 'mainnet.base.org'}. All three heights refer to {name} blocks.
      </p>
      {#each platforms as { stop, block: b, error }}
        <button class="row" disabled={!b} onclick={() => inspect(b)}>
          {stop.title}<b>
            {b ? '#' + b.height.toLocaleString() : '—'}
            {error ? '· stale' : ''} ›
          </b>
        </button>
        <p>{stop.info}</p>
      {/each}
      <h3>Recently observed</h3>
      <p>Polling can skip intermediate blocks. No pending feed is assumed.</p>
      {#each recent as b (b.id)}
        <button class="row" onclick={() => inspect(b)}>
          #{b.height.toLocaleString()} <b>{b.rows.length} tx · {blockAge(b.timestamp, now)} ›</b>
        </button>
      {/each}
    {/if}
  </div>
</dialog>

<style>
  .summary {
    display: grid;
    align-content: center;
    margin-inline-start: auto;
    padding: 0 12px;
    font-size: 14px;
  }
  .reverse .summary {
    margin-inline: auto 0;
  }
  .data {
    background: transparent;
    height: 100%;
    font-size: 16px;
    padding: 0 clamp(6px, 2cqw, 20px);
    border-radius: 0;
  }
  .data:hover {
    background: #ffffff0d;
  }
  .corridor {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: auto;
    container-type: inline-size;
  }
  .road {
    height: 100%;
    min-height: 520px;
    position: relative;
    background-color: #d9d1c9;
    background-image:
      linear-gradient(#0001 1px, transparent 1px),
      linear-gradient(90deg, #0001 1px, transparent 1px);
    background-size: 48px 48px;
    container-type: size;
  }
  .scene,
  .stops {
    position: absolute;
    inset: 0;
  }
  .stops {
    display: grid;
    grid-template-rows: repeat(3, 1fr);
    right: min(32cqw, 16.36cqh);
    pointer-events: none;
  }
  .mirrored .stops {
    left: min(32cqw, 16.36cqh);
    right: 0;
  }
  .platform {
    display: grid;
    place-items: center;
    position: relative;
  }
  .platform:before {
    content: '';
    position: absolute;
    top: 50%;
    width: 50%;
    height: 6px;
    right: 0;
    background: repeating-linear-gradient(90deg, #fff9 0 14px, transparent 14px 19px);
  }
  .mirrored .platform:before {
    right: auto;
    left: 0;
  }
  .sign {
    position: relative;
    width: min(86%, 310px);
    pointer-events: auto;
    display: grid;
    gap: 2px;
    background: #1c2c3a;
    border: 3px solid #536272;
    box-shadow:
      0 4px #263747,
      4px 9px #0002;
    color: white;
    border-radius: 5px;
    text-align: left;
    padding: clamp(10px, 2cqh, 19px);
    font-size: clamp(12px, 2.4cqw, 15px);
    font-variant-numeric: tabular-nums;
  }
  .sign:before,
  .sign:after {
    content: '';
    position: absolute;
    top: calc(100% + 6px);
    height: 16px;
    width: 7px;
    left: 12%;
    background: #526374;
    border-right: 3px solid #2c3544;
  }
  .sign:after {
    left: auto;
    right: 12%;
  }
  .stripe {
    color: var(--signal);
    display: flex;
    align-items: center;
    gap: 7px;
    font-weight: 750;
  }
  .stripe i {
    width: 8px;
    height: 8px;
    background: currentColor;
    border-radius: 100%;
  }
  .sign strong {
    font-size: clamp(17px, 4cqw, 26px);
    letter-spacing: -0.035em;
  }
  .sign small {
    font-size: 0.93em;
    font-weight: 500;
    color: #c2d4e5;
  }
  .arrow {
    position: absolute;
    right: 6%;
    top: 40%;
    color: var(--signal);
    font-size: 22px;
  }
  :global(.lab[data-theme='Matrix']) .road {
    background-color: #08251b;
  }
  :global(.lab[data-theme='Matrix']) .sign {
    background: #021e12;
    border-color: #378a5e;
    box-shadow: 0 4px #123921;
  }
  :global(.lab[data-theme='Holiday']) .road {
    background-color: #e4f1f8;
  }
  :global(.lab[data-theme='Holiday']) .sign {
    background: #164738;
    border-color: white;
  }
  .failure {
    position: absolute;
    bottom: 0;
    background: #172636;
    color: white;
  }
  dialog {
    background: #142434;
    color: #fff;
    border: 1px solid #426479;
    border-radius: 16px;
    padding: 0;
    width: min(470px, 95vw);
    max-height: 82dvh;
    overscroll-behavior: contain;
  }
  dialog::backdrop {
    background: #09192770;
  }
  .top,
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .top {
    position: sticky;
    top: 0;
    background: #203646;
    padding: 8px 14px;
    z-index: 1;
  }
  .top button {
    font-size: 22px;
    padding: 1px 9px;
  }
  .details {
    padding: 15px;
    font-size: 14px;
  }
  .details p {
    color: #b6c8d7;
    margin: 8px 0 16px;
  }
  .details h3,
  .details h2 {
    margin: 12px 0 6px;
  }
  .row {
    width: 100%;
    margin: 4px 0;
    gap: 5px;
    text-align: left;
    padding: 10px;
    font-size: 13px;
  }
  .row b,
  a,
  .back {
    color: #8cebd8;
  }
  .details input {
    background: #091a26;
    padding: 9px;
    border: 1px solid #436172;
    border-radius: 7px;
    width: 100%;
  }
  a {
    overflow-wrap: anywhere;
  }
  .details .current {
    color: #97e5dd;
    margin-top: 12px;
    font-weight: 600;
  }
  .portrait {
    width: 112px;
    margin: 0 auto 14px;
  }
  dt {
    color: #b3cddd;
  }
  dd {
    margin: 4px 0 10px;
  }
  @container (max-width:480px) {
    .summary {
      padding: 0 4px;
      font-size: 12px;
    }
    .data {
      font-size: 14px;
    }
  }
</style>
