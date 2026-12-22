<script lang="ts">
  import { relayBase } from './relayBase.mjs'
  import ExplorerBar from './ExplorerBar.svelte'
  import { onMount, setContext } from 'svelte'
  import { sharePath, visualizerPath, type SharedItem } from './sharing.mjs'
  import { loadFollows, toggleFollow } from './follows'
  import { monero } from './monero'
  import MoneroRecord from './MoneroRecord.svelte'
  import { explorer } from './explorerPreference.mjs'
  import type { Chain } from './features'
  import Explorer from './Explorer.svelte'
  import { short, fetchBlock, type Block } from './live'
  import { refreshWhileVisible } from './refresh'
  import Lookup from './Lookup.svelte'
  import Address from './Address.svelte'
  import { refreshContracts, observeProjects } from './contracts'

  let { item }: { item: SharedItem | null } = $props()
  const names = {
    eth: 'Ethereum',
    btc: 'Bitcoin',
    ltc: 'Litecoin',
    bch: 'Bitcoin Cash',
    xmr: 'Monero',
  }
  const xmr = 'xmr' as Chain
  const street = $derived(item ? visualizerPath(item) : '/v/eth-btc')
  const title = $derived(
    item
      ? names[item.chain] +
          (item.kind === 'tx' ? ' transaction ' : ' ' + item.kind + ' ') +
          short(item.id)
      : 'Invalid explorer link',
  )
  setContext('street-style', { theme: 'Default' })
  let watch = $state<string[]>([])
  function sync() {
    if (item) watch = loadFollows(item.chain)
  }
  onMount(() => {
    sync()
    if (item?.chain !== 'eth') return
    void refreshContracts()
    const stop = observeProjects()
    const timer = setInterval(refreshContracts, 3600000)
    return () => {
      stop()
      clearInterval(timer)
    }
  })
  let block = $state.raw<Block>(),
    failed = $state(false),
    retry = $state(0)
  $effect(() => {
    const target = item
    if (target?.kind !== 'block' || target.chain === xmr) return
    const stop = new AbortController()
    void retry
    failed = false
    void fetchBlock(target.chain, target.id, stop.signal)
      .then((b) => {
        if (!stop.signal.aborted) block = b
      })
      .catch(() => {
        if (!stop.signal.aborted) failed = true
      })
    return () => stop.abort()
  })
  function tx(id: string) {
    if (item) location.assign(sharePath(item.chain, 'tx', id))
  }
  let height = $state<number>(),
    headHash = $state<string>()
  $effect(() => {
    const target = item
    if (!target || target.chain === xmr || target.kind === 'address') return
    return refreshWhileVisible(
      async (signal) => {
        try {
          const r = await fetch(relayBase + '/head/' + target.chain, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
          })
          if (!r.ok) throw Error()
          const data = await r.json()
          if (!signal.aborted && Number.isSafeInteger(data.height)) {
            height = data.height
            headHash = data.id
          }
        } catch {
          if (!signal.aborted) height = undefined
        }
      },
      target.chain === 'eth' ? 12000 : 30000,
    )
  })
  const favorites = $derived({
    xmr: item?.chain === xmr ? watch : loadFollows('xmr'),
    eth: item?.chain === 'eth' ? watch : loadFollows('eth'),
    btc: item?.chain === 'btc' ? watch : loadFollows('btc'),
    ltc: item?.chain === 'ltc' ? watch : loadFollows('ltc'),
    bch: item?.chain === 'bch' ? watch : loadFollows('bch'),
  })
  function toggle(id: string) {
    if (item) watch = toggleFollow(item.chain, watch, id)
  }
</script>

<svelte:head>
  <meta name="referrer" content="no-referrer" />
</svelte:head>
<svelte:window onstorage={sync} />

<div class="explorerPage">
  <ExplorerBar {names} {street} {favorites} network={item?.chain} />
  <main aria-label={title}>
    {#if !item}
      <div class="invalid">
        <h1>Invalid explorer link</h1>
        <p>Check the chain and the full block hash, transaction ID or address in the link.</p>
      </div>
    {:else if item.chain === xmr}
      <MoneroRecord
        network={monero.manifest.network!}
        target={item.kind + '/' + item.id}
        {watch}
        {toggle}
        visible
        standalone
        trace={() => {}}
        open={(key) => {
          const [kind, id] = key.split('/')
          location.assign($explorer(xmr, kind, id))
        }}
      />
    {:else if item.kind === 'block'}
      {#if block}
        <Explorer
          chain={item.chain}
          {block}
          provider="Relay"
          initialTab={location.hash === '#transactions'
            ? 'Transactions'
            : location.hash === '#stats'
              ? 'Stats'
              : 'Overview'}
          head={height}
          {headHash}
          {watch}
          {toggle}
          inspect={tx}
          lookup={tx}
          trace={() => {}}
        />
      {:else if failed}<p class="invalid">
          Block unavailable. <button onclick={() => retry++}>Retry</button>
        </p>
      {:else}<p class="invalid">Loading block…</p>{/if}
    {:else if item.kind === 'tx'}
      <Lookup head={height} {headHash} chain={item.chain} id={item.id} visible {watch} {toggle} />
    {:else}
      <Address
        chain={item.chain}
        address={item.id}
        visible
        history={[]}
        pool={null}
        followed={watch.includes(item.id)}
        toggle={() => toggle(item!.id)}
        inspect={(id) => location.assign(sharePath(item!.chain, 'tx', id))}
      />
    {/if}
  </main>
</div>

<style>
  .explorerPage {
    min-height: 100dvh;
    background: var(--page);
    color: var(--ink);
    --gutter: clamp(16px, 4vw, 80px);
  }
  main {
    display: block;
    padding: 0 var(--gutter) 48px;
  }
  .invalid {
    padding: 25px 0;
  }
</style>
