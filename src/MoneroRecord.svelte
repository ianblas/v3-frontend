<script lang="ts">
  import { untrack } from 'svelte'
  import { refreshWhileVisible } from './refresh'
  import { snapshot, type StreetFeed } from './mods/streets'
  import type { Network } from './mods/types'
  import type { Chain } from './features'
  import { rate, type Transaction } from './live'
  import { median } from './networkStats.mjs'
  import PassengerCard from './PassengerCard.svelte'
  import BusInterior from './BusInterior.svelte'
  import RecordHeader from './RecordHeader.svelte'
  import RecordTime from './RecordTime.svelte'
  import CopyValue from './CopyValue.svelte'
  import DataTransactions from './DataTransactions.svelte'
  let {
    network,
    feed,
    target,
    standalone = false,
    watch,
    visible,
    trace,
    toggle,
    open,
  }: {
    network: Network
    feed?: StreetFeed
    standalone?: boolean
    target: string
    watch: string[]
    visible: boolean
    trace: (id: string) => void
    toggle: (id: string) => void
    open: (key: string) => void
  } = $props()
  const chain = 'xmr' as Chain
  const isTx = $derived(target.startsWith('tx/'))
  const id = $derived(target.split('/')[1])
  const byHash = $derived(target.startsWith('block/'))
  const observed = $derived(
    feed?.archive.find((b) =>
      isTx ? b.rows.some((r) => r.id === id) : byHash ? b.id === id : b.height === Number(id),
    ),
  )
  const inPool = $derived(isTx && !!feed?.live?.seats.rows.has(id))
  let record = $state.raw<{ feed: StreetFeed; tip: number }>()
  let failed = $state(false)
  $effect(() => {
    record = undefined
    failed = false
    if (!visible || observed || inPool || (!isTx && !byHash) || !/^[a-f0-9]{64}$/.test(id)) return
    const key = target
    const node = network
    return refreshWhileVisible(async (signal) => {
      try {
        const r = await fetch(node.relay + '/' + key, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
          credentials: 'omit',
        })
        if (!r.ok) throw Error()
        const data = await r.json()
        const result = snapshot(node, data)
        if (signal.aborted) return
        const b = result.archive[0]
        if (
          !Number.isSafeInteger(data.tipHeight) ||
          data.tipHeight < b.height ||
          (key.startsWith('block/')
            ? b.id !== id
            : !b.rows.some((r) => r.id === id) && !result.live?.seats.rows.has(id))
        )
          throw Error()
        record = { feed: result, tip: data.tipHeight }
        failed = false
        return result.live ? 8000 : 60000
      } catch {
        if (!signal.aborted) {
          failed = true
          record = undefined
        }
        return 30000
      }
    }, 30000)
  })
  const head = $derived(feed?.archive[0] ?? record?.feed.archive[0])
  const tip = $derived(Math.max(head?.height ?? 0, record?.tip ?? 0))
  const block = $derived(
    observed ?? (record && !record.feed.live ? record.feed.archive[0] : undefined),
  )
  const height = $derived(block?.height ?? (byHash ? undefined : Number(id)))
  const live = $derived(record?.feed.live ?? feed?.live)
  const bus = $derived(
    !isTx && !byHash && live ? live.buses[Number(id) - live.block.height - 1] : undefined,
  )
  const unavailable = $derived(
    failed
      ? 'Record unavailable. Retrying…'
      : isTx || byHash
        ? 'Loading record…'
        : (feed?.error ??
          (head ? 'Outside the observed blocks and current forecast.' : 'Connecting…')),
  )
  const tx = $derived(
    isTx ? (block?.rows.find((r) => r.id === id) ?? live?.seats.rows.get(id)) : undefined,
  )
  const slot = $derived(live?.seats.assignments.get(id))
  const rows = $derived(block?.rows ?? bus?.ids?.map((i) => live!.seats.rows.get(i)!) ?? [])
  const ids = $derived(rows.map((r) => r.id))
  const byId = $derived(new Map(rows.map((r) => [r.id, r])))
  const fees = $derived(rows.map((r) => r.fee))
  const used = $derived(block?.used ?? rows.reduce((n, t) => n + t.size, 0))
  const capacity = $derived(block?.limit ?? head?.limit ?? 0)
  const inspect = (hash: string) => open('tx/' + hash)
  let tab = $state(
    untrack(() =>
      standalone && location.hash === '#transactions'
        ? 'Transactions'
        : standalone && location.hash === '#stats'
          ? 'Stats'
          : 'Overview',
    ),
  )
  let view = $state({ x: 0, y: 0, z: 1 })
  const active = $derived(
    tab === 'Following' && !ids.some((i) => watch.includes(i)) ? 'Overview' : tab,
  )
  $effect(() => {
    if (active !== 'Map') trace('')
  })
  const unit = ' nXMR/B'
</script>

<article class="record" aria-label={isTx ? 'Transaction details' : 'Block details'}>
  <RecordHeader
    {chain}
    kind={isTx ? 'tx' : 'block'}
    id={isTx ? id : (block?.id ?? id)}
    heading={isTx ? 'Transaction Details' : 'Block'}
    subtitle={isTx || height == null ? undefined : '#' + height.toLocaleString()}
  >
    {#snippet actions()}
      {#if isTx}<button onclick={() => toggle(id)} aria-pressed={watch.includes(id)}>
          {watch.includes(id) ? '★ Following' : '☆ Follow'}
        </button>{/if}
    {/snippet}
  </RecordHeader>
  <div class="recordTabs">
    {#each isTx ? ['Overview'] : ['Overview', 'Transactions', 'Map', 'Stats', ...(ids.some( (i) => watch.includes(i) ) ? ['Following'] : [])] as name}
      <button aria-pressed={active === name} onclick={() => (tab = name)}>{name}</button>
    {/each}
  </div>
  {#if isTx}
    <div class="sheet"><PassengerCard {chain} {network} {id} {tx} {watch} {visible} /></div>
    <div class="sheet dataSheet">
      <dl class="dataRows">
        <dt class="wide">Transaction Hash</dt>
        <dd class="hashLine"><code>{id}</code><CopyValue value={id} label="transaction hash" /></dd>
        {@render status(!!tx)}
        {#if tx}
          {#if head && (block || slot != null)}
            {const n = $derived(block?.height ?? head.height + 1 + slot!)}
            <dt>{block ? 'Block' : 'Estimated Block'}</dt>
            <dd>
              {#if standalone && !block}#{n.toLocaleString()}
              {:else}<button
                  class="textLink"
                  onclick={() => open(block ? 'block/' + block.id : 'height/' + n)}
                >
                  #{n.toLocaleString()}
                </button>{/if}
            </dd>
          {/if}
          {#if block}<dt>Timestamp</dt>
            <dd><RecordTime seconds={block.timestamp} /></dd>{/if}
          {#if tx.seen}<dt>First Seen</dt>
            <dd><RecordTime seconds={tx.seen} /></dd>{/if}

          <dt>Sender, recipient and amount</dt>
          <dd>Private</dd>
          <dt>Transaction Fee</dt>
          <dd>{tx.paid ?? '—'}</dd>
          <dt>Fee Rate</dt>
          <dd>{rate(tx.fee)}{unit}</dd>
          <dt>Size</dt>
          <dd>{tx.size.toLocaleString()} B</dd>
          {#if tx.payment}<dt>Payment ID</dt>
            <dd>{tx.payment}</dd>{/if}
        {/if}
      </dl>
    </div>
  {:else if !head || (!block && !bus)}
    <div class="sheet">
      {unavailable}
    </div>
  {:else if active === 'Overview'}
    <div class="sheet dataSheet">
      <dl class="dataRows">
        <dt>Block Height</dt>
        <dd>{height?.toLocaleString()}</dd>
        {@render status(true)}
        {#if block}<dt>Timestamp</dt>
          <dd><RecordTime seconds={block.timestamp} /></dd>{/if}
        <dt>Transactions</dt>
        <dd class="inline">
          <button class="textLink" onclick={() => (tab = 'Transactions')}>
            {rows.length.toLocaleString()} transactions
          </button><button class="micro" onclick={() => (tab = 'Map')}>View map</button>
        </dd>
      </dl>
      <dl class="dataRows">
        <dt>{block ? 'Weight' : 'Estimated Weight'}</dt>
        <dd>
          {used.toLocaleString()}{#if !block || block.height === tip}
            / {capacity.toLocaleString()} ({((100 * used) / capacity).toFixed(1)}%)
          {/if}
        </dd>
        <dt>Median Rate</dt>
        <dd>{fees.length ? rate(median(fees)!) + unit : '—'}</dd>
        {#if block}
          <dt class="wide">Block Hash</dt>
          <dd class="hashLine">
            <code>{block.id}</code><CopyValue value={block.id} label="block hash" />
          </dd>
          <dt class="wide">Parent Hash</dt>
          <dd class="hashLine">
            <code>{block.parent}</code><CopyValue value={block.parent} label="parent hash" />
          </dd>
        {:else}<dt>Estimate</dt>
          <dd>Based on transaction bytes. Inclusion can change.</dd>{/if}
      </dl>
    </div>
  {:else if active === 'Map'}
    <div class="sheet">
      {#if ids.length}<BusInterior
          bind:view
          {network}
          {chain}
          {ids}
          matches={ids}
          rows={byId}
          {trace}
          {inspect}
          price={(r: Transaction) => r.fee}
          {watch}
          confirmed={!!block}
          load={block && block.height !== tip ? 1 : used / capacity}
        />
      {:else}Waiting for transactions…{/if}
    </div>
  {:else if active === 'Stats'}
    <div class="sheet dataSheet">
      <dl class="dataRows">
        <dt>Transactions</dt>
        <dd>{rows.length.toLocaleString()}</dd>
        <dt>Total Fees</dt>
        <dd>{Number(rows.reduce((n, t) => n + parseFloat(t.paid ?? '0'), 0).toFixed(12))} XMR</dd>
        <dt>Lowest Rate</dt>
        <dd>{fees.length ? rate(Math.min(...fees)) + unit : '—'}</dd>
        <dt>Median Rate</dt>
        <dd>{fees.length ? rate(median(fees)!) + unit : '—'}</dd>
        <dt>Highest Rate</dt>
        <dd>{fees.length ? rate(Math.max(...fees)) + unit : '—'}</dd>
      </dl>
    </div>
  {:else}
    <div class="sheet">
      {#key active}<DataTransactions
          {chain}
          pool={null}
          block={{
            ...(block ?? head),
            height: height!,
            rows: active === 'Following' ? rows.filter((t) => watch.includes(t.id)) : rows,
          }}
          {inspect}
          forecast={!!bus}
        />{/key}
    </div>
  {/if}
</article>

{#snippet status(found: boolean)}
  <dt>Status</dt>
  <dd class="inline">
    {#if found}<span class={{ pill: true, ok: !!block, warn: !block }}>
        {block ? '✓ Confirmed' : 'Pending'}
      </span>
      {#if head && block}{const count = $derived(tip - block.height + 1)}
        <span class="pill">{count} {count === 1 ? 'Confirmation' : 'Confirmations'}</span>{/if}
    {:else}{unavailable}{/if}
  </dd>
{/snippet}
