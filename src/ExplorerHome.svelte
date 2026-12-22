<script lang="ts">
  import { cashName } from './venues.mjs'
  import { relayBase } from './relayBase.mjs'
  import { onMount, setContext, untrack } from 'svelte'
  import type { Chain } from './features'
  import type { Pool, Source } from './mempool'
  import { amount, rate, short, unit, fetchBlock, type Block } from './live'
  import RecentBlocks from './RecentBlocks.svelte'
  import { describe, registry, observeProjects, refreshContracts } from './contracts'
  import { services } from './mods/core'
  import { discover } from './protocol.mjs'
  import { gasForecaster } from './gasEstimate.mjs'
  import { nextBase } from './projections.mjs'
  import { sharePath } from './sharing.mjs'
  import { loadFollows, toggleFollow } from './follows'
  import { addHead, explorerRoute } from './site/explorer.mjs'
  import ExplorerBar from './ExplorerBar.svelte'
  import Network from './Network.svelte'
  import ActivityHouse from './ActivityHouse.svelte'
  import House from './House.svelte'
  import { projectInfo } from './venues.mjs'
  import Directory from './Directory.svelte'
  import { monero, moneroStream } from './monero'
  import { observeStreet, type StreetFeed } from './mods/streets'
  import DataTransactions from './DataTransactions.svelte'
  import PoolDrawer from './PoolDrawer.svelte'

  const chains: Chain[] = ['eth', 'btc', 'ltc', 'bch']
  const xmr = 'xmr' as Chain
  const names = {
    eth: 'Ethereum',
    btc: 'Bitcoin',
    ltc: 'Litecoin',
    bch: 'Bitcoin Cash',
    xmr: 'Monero',
  }
  let xmrFeed = $state.raw<StreetFeed>()
  let recent = $state.raw<Record<Chain, Block[]>>({ eth: [], btc: [], ltc: [], bch: [], [xmr]: [] })
  const status = $state({
    eth: 'Connecting…',
    btc: 'Connecting…',
    ltc: 'Connecting…',
    bch: 'Connecting…',
    xmr: 'Select to load',
  })
  let route = $state(explorerRoute(location.hash))
  const project = $derived(route.project && $registry[route.project] && projectInfo(route.project))
  const chain = $derived(route.chain as Chain)
  const head = $derived(recent[chain][0])
  const base = $derived('#' + chain)
  let pendingSource = $state.raw<Source>()
  let sourceStatus = $state('Connecting to mempool…')
  let marketSupported = $state(false)
  let feeReading = $state<string>()
  let estimate = $state<string>()
  let inventory = $state.raw<{ chain: Chain; pool: Pool } | null>(null)
  const raw = $derived(inventory?.chain === chain ? inventory.pool : null)
  let pendingStatus = $state('Connecting to mempool…')
  const poolStatus = $derived(
    chain === xmr
      ? (xmrFeed?.error ?? 'Blocks only')
      : chain === 'eth' && !pendingSource
        ? sourceStatus
        : pendingStatus,
  )
  const estimateGas = gasForecaster()
  const pool = $derived.by(() => {
    if (chain === xmr) return xmrFeed?.live?.pool ?? null
    if (!raw || !head) return null
    const data = $services.get('txstreet.reconcile@1')(raw, recent[chain], undefined).result
    return (
      chain === 'eth'
        ? estimateGas(data, recent.eth, nextBase(head.baseFee ?? 0, head.used, head.limit))
        : data
    ) as Pool
  })
  const blockLimit = $derived(chain === 'eth' ? 25 : 5)
  const standardForecasts = $derived(
    chain !== xmr && pool && head
      ? $services.get('txstreet.forecast@1')(chain, pool, head, blockLimit)
      : [],
  )
  const forecasts = $derived(chain === xmr ? (xmrFeed?.live?.buses ?? []) : standardForecasts)
  const backlog = $derived(
    pool
      ? Math.max(0, pool.ids.length - forecasts.reduce((total, b) => total + b.count, 0))
      : undefined,
  )
  const blockHref = (block: Block) => sharePath(chain, 'block', block.id)
  const openAddress = (id: string) => location.assign(sharePath(chain, 'address', id))
  function inspectDestination(id: string) {
    const group = projectInfo(id)
    if (group?.contracts.length > 1) location.hash = '#eth/projects/' + group.address
    else openAddress(id)
  }
  const readWatch = () => ({
    eth: loadFollows('eth'),
    btc: loadFollows('btc'),
    ltc: loadFollows('ltc'),
    bch: loadFollows('bch'),
    xmr: loadFollows('xmr'),
  })
  let favorites = $state.raw(readWatch())
  setContext('street-style', { theme: 'Default' })

  // Only subscribe to the combined Monero block and pool feed on its own tab.
  onMount(() => {
    const stop = new AbortController()
    const subscriptions = chains.map((c) =>
      $services.get('txstreet.blocks@1')(
        c,
        (block) => {
          recent = { ...recent, [c]: addHead(recent[c], block) }
        },
        (msg) => (status[c] = msg),
      ),
    )
    let retry: number
    async function connect() {
      try {
        const res = await fetch(relayBase + '/capabilities', {
          signal: AbortSignal.any([stop.signal, AbortSignal.timeout(6000)]),
        })
        if (!res.ok) throw Error()
        const info = await res.json()
        if (stop.signal.aborted) return
        const [first] = discover(info)
        pendingSource = first ? { id: first.id, name: first.name, pollMs: first.pollMs } : undefined
        sourceStatus = 'Pending unavailable'
        marketSupported = !!info.modules?.includes('market')
        if (info.modules?.includes('observed-projects')) subscriptions.push(observeProjects())
      } catch {
        if (stop.signal.aborted) return
        sourceStatus = 'Pending feed delayed · retrying'
        retry = window.setTimeout(connect, 8000)
      }
    }
    void connect()
    void refreshContracts()
    const timer = setInterval(refreshContracts, 3600000)
    return () => {
      stop.abort()
      clearTimeout(retry)
      clearInterval(timer)
      for (const end of subscriptions) end()
    }
  })
  $effect(() => {
    const c = chain,
      source = c === 'eth' ? pendingSource : undefined
    inventory = null
    pendingStatus = 'Connecting to mempool…'
    if (c === xmr) {
      status.xmr = 'Connecting…'
      const stop = observeStreet(
        monero,
        (next) => {
          xmrFeed = next
          recent = { ...recent, [xmr]: next.archive }
          status.xmr = next.error ?? ''
        },
        undefined,
        moneroStream,
      )
      return () => {
        stop()
        xmrFeed = undefined
        recent = { ...recent, [xmr]: [] }
        status.xmr = 'Select to load'
      }
    }
    if (c === 'eth' && !source) return
    return $services.get('txstreet.pool@1')(
      c,
      (next) => {
        inventory = next ? { chain: c, pool: next } : null
        pendingStatus = next ? '' : 'Pending unavailable'
      },
      source,
    )
  })

  // A future height stays fixed while its position in the forecast changes.
  let confirmedError = $state(false)
  const confirmed = $derived(route.height > 0 && head?.height >= route.height)
  $effect(() => {
    confirmedError = false
    if (!confirmed) return
    const stop = new AbortController()
    const c = chain
    void fetchBlock(c, String(route.height), stop.signal)
      .then((b) => {
        if (!stop.signal.aborted) location.replace(sharePath(c, 'block', b.id))
      })
      .catch(() => {
        if (!stop.signal.aborted) confirmedError = true
      })
    return () => stop.abort()
  })
  function poolLink(id: string, block: Block) {
    if (!id) location.hash = base + '/mempool'
    else if (id.startsWith('bus:'))
      location.hash = base + '/next/' + (block.height + Number(id.slice(4)) + 1)
    else location.assign(sharePath(chain, 'tx', id))
  }
  let tab = $state('Confirmed')
  const limit = 8
  const waiting = $derived(tab === 'Pending')
  const rows = $derived((waiting ? pool : head)?.rows ?? [])
  const number = (n: number) => n.toLocaleString('en-US')
  const usage = $derived(
    head && head.limit > 0 ? Math.round((head.used / head.limit) * 100) + '%' : '—',
  )
  const pendingLabel = (p: Pool) =>
    p.coverageLimit ? 'Limited pool' : p.streamOnly ? 'Observed' : p.stream ? 'Pending' : 'Snapshot'
  const inlinePage = $derived(
    route.page === 'stats' ? 'Stats' : route.page === 'charts' ? 'Charts' : 'Overview',
  )
</script>

<svelte:window
  onhashchange={() => {
    route = explorerRoute(location.hash)
    tab = 'Confirmed'
  }}
  onstorage={() => (favorites = readWatch())}
/>
<div class="explorerPage">
  <ExplorerBar
    street={'/v/' + chain}
    {names}
    {favorites}
    blocks={recent}
    pools={{ eth: null, btc: null, ltc: null, bch: null, [chain]: pool }}
    source={pendingSource?.id}
  />
  <main class="dashboard">
    <div class="content">
      <div class="heading"><h1>Block explorer</h1></div>
      <div class="networks" role="group" aria-label="Explorer network">
        {#each [...chains, xmr] as c}
          {const block = $derived(recent[c][0])}
          <a
            class="network"
            href={'#' + c}
            aria-current={chain === c ? 'page' : undefined}
            aria-label={names[c]}
          >
            <span class="name">
              <img src={'/art/' + c + '.png'} alt="" width="28" height="28" />
              <b>{names[c]}</b><small>{c.toUpperCase()}</small>
              <span
                class={{ dot: true, live: !!block && !status[c] }}
                title={status[c] || 'Following blocks'}
              ></span>
            </span>
            <span class="height">{block ? '#' + number(block.height) : status[c]}</span>
            <span class="meta">
              {block ? status[c] || number(block.rows.length) + ' transactions' : ''}
            </span>
          </a>
        {/each}
      </div>
      <div class="toolbar">
        <h2>{names[chain]}</h2>
        {#if status[chain]}<span role="status">{status[chain]}</span>{/if}
        <nav class="actions" aria-label="Network data">
          {#each ['Overview', 'Mempool', 'Stats', 'Charts', ...(chain === 'eth' ? ['Projects'] : [])] as label}
            <a
              href={label === 'Overview' ? base : base + '/' + label.toLowerCase()}
              aria-current={label.toLowerCase() === route.page ||
              (route.page === 'next' && label === 'Mempool')
                ? 'page'
                : undefined}
            >
              {label}
            </a>
          {/each}
        </nav>
      </div>
      {#if route.shop && chain !== 'eth'}
        <div class="panel">
          <a class="link" href={base}>← {names[chain]}</a>
          {#key chain + route.shop}
            <ActivityHouse
              {chain}
              id={route.shop}
              {pool}
              history={recent[chain]}
              pending={(id) => location.assign(id ? sharePath(chain, 'tx', id) : base + '/mempool')}
              confirmed={(b, id) => location.assign(id ? sharePath(chain, 'tx', id) : blockHref(b))}
            />
          {/key}
        </div>
      {:else if route.project}
        <div class="panel">
          <a class="link" href="#eth/projects">← All projects</a>
          {#if project}
            {#key project.address}
              <House
                address={project.address}
                {pool}
                history={recent.eth}
                pending={(id) => location.assign(sharePath('eth', 'tx', id))}
                confirmed={(_, id) => location.assign(sharePath('eth', 'tx', id))}
                follow={favorites.eth.includes(project.address)}
                toggle={() =>
                  (favorites = {
                    ...favorites,
                    eth: toggleFollow('eth', favorites.eth, project.address),
                  })}
              />
            {/key}
          {:else}<p>This address has no project in the loaded registry.</p>{/if}
        </div>
      {:else if head}
        {#key chain}
          <Network
            {chain}
            name={names[chain]}
            monero={chain === xmr ? xmrFeed : undefined}
            processorHistory={chain !== xmr && chain !== 'bch'}
            block={head}
            {pool}
            recent={recent[chain]}
            explore={(b) => location.assign(blockHref(b))}
            {backlog}
            {marketSupported}
            estimated={chain === 'ltc' || !pool?.rows.length}
            {inlinePage}
            feed={pool?.sourceName ?? names[chain]}
            onFee={(v, e) => {
              feeReading = v
              estimate = e
            }}
            unavailable={poolStatus}
          />
        {/key}
        {#if route.page === 'projects'}
          <div class="panel">
            <Directory {pool} {head} following={favorites.eth} inspect={inspectDestination} />
          </div>
        {:else if route.page === 'mempool' || route.page === 'next'}
          <div class="panel">
            {#if confirmed}
              {#if confirmedError}<p>
                  Confirmed block unavailable. <a class="link" href={base}>Recent blocks</a>
                </p>
              {:else}<p>Opening confirmed block…</p>{/if}
            {:else if !pool}
              <p role="status">{poolStatus}</p>
            {:else if chain === xmr}
              <DataTransactions
                {chain}
                {pool}
                block={head}
                inspect={(id) => location.assign(sharePath(xmr, 'tx', id))}
              />
            {:else if route.height > head.height + blockLimit}
              <p>
                This height is outside the current forecast. <a
                  class="link"
                  href={base + '/mempool'}
                >
                  Explore mempool
                </a>
              </p>
            {:else}
              {#key route}
                <!-- Preserve the opening snapshot for comparison while latest updates. -->
                {const opening = untrack(() => pool!)}
                {const atBlock = untrack(() => head)}
                <PoolDrawer
                  {chain}
                  pool={opening}
                  block={atBlock}
                  initial={route.height ? 'bus:' + (route.height - atBlock.height - 1) : ''}
                  projections={standardForecasts}
                  latest={pool}
                  history={recent[chain]}
                  watch={favorites[chain]}
                  max={blockLimit}
                  trace={() => {}}
                  inspect={poolLink}
                  inspectBlock={(b, id) =>
                    location.assign(id ? sharePath(chain, 'tx', id) : blockHref(b))}
                />
              {/key}
            {/if}
          </div>
        {:else if route.page === 'overview'}
          <div class="summary">
            <a href={blockHref(head)}>
              <span>Latest block</span><strong>#{number(head.height)}</strong>
              <small>{number(head.rows.length)} transactions</small>
            </a>
            <a href={blockHref(head) + '#stats'}>
              <span>
                {chain === 'eth'
                  ? 'Gas used'
                  : chain === 'bch'
                    ? 'Bytes / 32 MB reference'
                    : 'Block weight'}
              </span>
              <strong>{usage}</strong><small>{number(head.used)} / {number(head.limit)}</small>
            </a>
            <a href={base + '/stats'}>
              <span>
                {chain === 'eth'
                  ? 'Gas price'
                  : chain === xmr
                    ? 'Next block median'
                    : chain === 'bch'
                      ? 'Pending median'
                      : 'Fast fee'}
              </span>
              <strong>{chain === xmr ? (xmrFeed?.rate ?? '—') : (feeReading ?? '—')}</strong><small>
                {chain === xmr ? 'Estimated fee rate' : estimate || 'Transfer estimate unavailable'}
              </small>
            </a>
            <a href={base + '/mempool'}>
              <span>Mempool</span><strong>
                {pool
                  ? number(pool.ids.length)
                  : poolStatus.startsWith('Connecting')
                    ? 'Connecting…'
                    : 'Blocks only'}
              </strong>
              <small>
                {pool
                  ? pendingLabel(pool) + ' · ' + new Date(pool.at).toLocaleTimeString()
                  : poolStatus.startsWith('Connecting')
                    ? 'Waiting for pending data'
                    : poolStatus}
              </small>
            </a>
          </div>
          <div class="columns">
            <div class="left">
              <div class="panel">
                {#key chain}<RecentBlocks
                    {chain}
                    recent={recent[chain]}
                    {blockHref}
                    openBlock={(b) => location.assign(blockHref(b))}
                  />{/key}
              </div>
              <div class="panel">
                <div class="line">
                  <h3>Upcoming blocks</h3>
                  <small>Estimated</small>
                </div>
                {#each forecasts.slice(0, 4) as next, i}
                  <a
                    class="future edgeRow"
                    href={chain === xmr
                      ? base + '/mempool'
                      : base + '/next/' + (head.height + i + 1)}
                  >
                    <b>#{number(head.height + i + 1)}</b><span>{number(next.count)} tx</span>
                    <progress value={next.load} max="1" aria-label="Estimated capacity"></progress>
                  </a>
                {:else}<p>{pool ? 'No projections available' : poolStatus}</p>{/each}
                {#if pool}<a class="more" href={base + '/mempool'}>Explore mempool →</a>{/if}
              </div>
            </div>
            <div class="panel transactions">
              <div class="line">
                <h3>Transactions</h3>
                <div class="tabs">
                  {#each ['Confirmed', 'Pending'] as t}
                    <button
                      aria-pressed={tab === t}
                      onclick={() => {
                        tab = t
                      }}
                    >
                      {t}
                    </button>
                  {/each}
                </div>
              </div>
              <p>
                {waiting
                  ? pool
                    ? number(rows.length) + ' with details · ' + (pool.sourceName || names[chain])
                    : poolStatus
                  : 'Block #' + number(head.height) + ' · Inclusion order'}
              </p>
              {#if rows.length}
                <div class="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Transaction ID</th><th>
                          {chain === 'eth' ? 'Destination' : 'Activity'}
                        </th><th>Fee rate</th><th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {#each rows.slice(0, limit) as tx, i (tx.id)}
                        <tr>
                          <td>
                            <a class="link" title={tx.id} href={sharePath(chain, 'tx', tx.id)}>
                              {short(tx.id)}
                            </a>
                          </td>
                          <td>
                            {#if chain === 'eth' && tx.to}
                              <a
                                class="link"
                                title={tx.to}
                                href={sharePath(chain, 'address', tx.to)}
                              >
                                {$registry[tx.to]?.name || short(tx.to)}
                              </a>
                            {:else if chain === 'eth'}{describe(tx, $registry)}
                            {:else if chain === xmr}Private transfer{:else}{!waiting && i === 0
                                ? 'Coinbase'
                                : chain === 'bch'
                                  ? cashName(tx.activity)
                                  : tx.activity || 'Transfer'}{/if}
                          </td>
                          <td>
                            {!waiting && chain !== 'eth' && chain !== xmr && i === 0
                              ? '—'
                              : Number.isFinite(tx.fee)
                                ? rate(tx.fee) + ' ' + unit(chain)
                                : '—'}
                          </td>
                          <td title={tx.amount ? amount(tx.amount, chain) : ''}>
                            {chain === xmr ? 'Private' : tx.amount ? amount(tx.amount, chain) : '—'}
                          </td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>
              {:else if waiting && pool}
                <p>Individual transaction details aren’t available from this feed.</p>
              {/if}
              {#if rows.length > limit}
                <a
                  class="more"
                  href={waiting ? base + '/mempool' : blockHref(head) + '#transactions'}
                >
                  {waiting
                    ? 'All pending transactions'
                    : 'View all ' + number(rows.length) + ' transactions'} →
                </a>
              {/if}
            </div>
          </div>
        {/if}
      {:else}<div class="panel">
          <p>Waiting for the latest {names[chain]} block. The feed will retry automatically.</p>
        </div>{/if}
    </div>
  </main>
</div>

<style>
  .explorerPage {
    --gutter: clamp(16px, 4vw, 80px);
    --accent: var(--primary);
    background: var(--page);
    min-height: 100dvh;
    color: var(--ink);
  }
  main.dashboard {
    display: block;
    overflow: auto;
    overscroll-behavior: contain;
    background: var(--page);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .content {
    max-width: 1480px;
    padding: 30px clamp(16px, 3vw, 48px) 72px;
    margin: auto;
  }
  .heading,
  .toolbar,
  .line,
  .actions,
  .name,
  .tabs {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .heading,
  .line {
    justify-content: space-between;
  }
  .heading,
  .toolbar,
  .line {
    flex-wrap: wrap;
  }
  .toolbar {
    margin: 28px 0 14px;
  }
  .toolbar > span,
  p,
  .meta,
  small,
  .summary span {
    color: var(--muted);
    font-size: 13px;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
  }
  h1 {
    font-size: 26px;
    letter-spacing: -0.03em;
  }
  h2 {
    font-size: 21px;
  }
  h3 {
    font-size: 16px;
  }
  a {
    text-decoration: none;
    color: inherit;
  }
  button,
  a {
    font-size: 13px;
    color: var(--ink);
    font-weight: 550;
  }

  .more,
  .link,
  .future b {
    color: var(--link);
  }
  .link:hover,
  .more:hover {
    text-decoration: underline;
  }
  .networks,
  .summary,
  .columns,
  .left {
    display: grid;
    gap: 14px;
  }
  .networks {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    margin-top: 18px;
  }
  .network,
  .panel,
  .summary {
    border: 1px solid var(--rule);
    box-shadow: var(--card-shadow);
    background: var(--paper);
    border-radius: 13px;
  }
  .network {
    display: grid;
    gap: 4px;
    padding: 17px 20px;
  }
  .network:hover {
    border-color: var(--edge);
  }
  .network[aria-current] {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
  }
  .network img {
    border-radius: 50%;
  }
  .dot {
    background: var(--warn);
    border-radius: 50%;
    height: 8px;
    width: 8px;
    margin-left: auto;
  }
  .live {
    background: var(--primary);
  }
  .height {
    font-weight: 650;
    font-size: 20px;
    margin-top: 6px;
    letter-spacing: -0.02em;
  }
  .actions {
    margin-left: auto;
    flex-wrap: wrap;
    gap: 6px;
  }
  .actions a,
  .tabs button {
    padding: 8px 12px;
  }
  .actions a {
    border-radius: 8px;
    color: var(--muted);
  }
  .actions a:hover,
  .actions a[aria-current] {
    background: var(--selected);
    color: var(--link);
  }
  .summary {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
    overflow: hidden;
    margin-bottom: 15px;
  }
  .summary a {
    display: grid;
    align-content: start;
    gap: 6px;
    padding: 18px;
    text-align: left;
    background: transparent;
    border-radius: 0;
  }
  .summary a:hover,
  .future:hover,
  tr:has(td):hover {
    background: var(--subtle);
  }
  .summary a + a {
    border-left: 1px solid var(--rule);
  }
  strong {
    font-size: 19px;
    font-weight: 620;
    overflow-wrap: anywhere;
  }
  small {
    font-weight: 450;
  }
  .columns {
    grid-template-columns: minmax(304px, 0.86fr) minmax(0, 1.8fr);
    align-items: start;
  }
  .panel {
    --row-inset: 18px;
    padding: var(--row-inset);
    min-width: 0;
    overflow: hidden;
  }
  .panel :global(.recent .sectionTitle) {
    font-size: 16px;
    font-weight: 650;
    margin: 0 0 14px;
  }
  .panel :global(.recent .block) {
    height: 43px;
  }
  .future {
    display: grid;
    align-items: center;
    grid-template-columns: 1.3fr 1fr 0.8fr;
    gap: 8px;
    border-radius: 0;
    border-top: 1px solid var(--rule);
    padding: 12px 0;
    background: none;
    width: 100%;
    text-align: left;
  }
  .future span {
    color: var(--muted);
  }
  .future progress {
    width: 100%;
    height: 7px;
    accent-color: var(--primary);
  }
  .line {
    margin-bottom: 12px;
  }
  .tabs {
    gap: 3px;
  }
  .tabs button {
    background: transparent;
    color: var(--muted);
  }
  .tabs button[aria-pressed='true'] {
    background: var(--selected);
    color: var(--link);
  }
  .scroll {
    overflow: auto;
    margin: 12px -18px 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    white-space: nowrap;
    font-size: 13px;
    text-align: left;
  }
  td,
  th {
    padding: 13px 17px;
    border-block: 1px solid var(--rule);
  }
  th {
    font-weight: 550;
    color: var(--muted);
    background: var(--subtle);
    padding-block: 10px;
  }
  th:nth-child(n + 3),
  td:nth-child(n + 3) {
    text-align: right;
  }
  .more,
  .link {
    padding: 0;
    background: none;
    border-radius: 0;
  }
  .link {
    display: inline-block;
    font-family: ui-monospace, monospace;
    max-width: 19ch;
    overflow: hidden;
    vertical-align: middle;
    text-overflow: ellipsis;
  }
  .more {
    display: inline-block;
    margin-top: 15px;
  }
  @media (max-width: 980px) {
    .columns {
      grid-template-columns: 1fr;
    }
    .left {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .summary {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .summary a:nth-child(n + 3) {
      border-top: 1px solid var(--rule);
    }
    .summary a:nth-child(3) {
      border-left: none;
    }
  }
  @media (max-width: 670px) {
    .content {
      padding: 18px 12px 52px;
    }
    h1 {
      font-size: 21px;
    }
    .name b,
    .height,
    .meta,
    .dot {
      display: none;
    }
    .name {
      gap: 6px;
      justify-content: center;
    }
    .name img {
      width: 22px;
      height: 22px;
    }
    .name small {
      font-weight: 650;
      color: var(--ink);
    }
    .networks {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px;
    }
    .network {
      padding: 11px 3px;
    }
    .toolbar {
      margin: 20px 0 12px;
    }
    .actions {
      margin: 0;
      flex-basis: 100%;
    }
    .actions a,
    .tabs button {
      padding: 8px;
      font-size: 12px;
    }
    .left {
      grid-template-columns: 1fr;
      display: contents;
    }
    .transactions {
      grid-row: 2;
    }
    .panel {
      --row-inset: 12px;
    }
    .summary a {
      padding: 12px;
    }
    .summary small,
    .summary span {
      font-size: 12px;
    }
    strong {
      font-size: 16px;
    }
    .scroll {
      margin-inline: -12px;
    }
    .line {
      gap: 4px;
    }
    .future {
      font-size: 12px;
    }
  }
</style>
