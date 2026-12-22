<script lang="ts">
  import { cashName } from './venues.mjs'
  import { explorer, recordLink } from './explorerPreference.mjs'
  import { groups, blockCSV } from './blockTools.mjs'
  import TransactionLink from './TransactionLink.svelte'
  import { confirmationCount, executionBurn } from './recordValues.mjs'
  import RecordHeader from './RecordHeader.svelte'
  import RecordTime from './RecordTime.svelte'
  import CopyValue from './CopyValue.svelte'
  import { sharePath } from './sharing.mjs'
  import { fetchBlock } from './live'
  import AddressLink from './AddressLink.svelte'
  import BusInterior from './BusInterior.svelte'
  import { registry, describe } from './contracts'
  import { type Block, amount, rate, unit } from './live'
  import type { Chain } from './features'
  let {
    lookup,
    provider,
    initialTab,
    head,
    headHash,
    onBlock,
    inspect,
    chain,
    block,
    trace,
    watch,
    toggle,
  }: {
    lookup: (id: string) => void
    provider: string
    initialTab: string
    head?: number
    headHash?: string
    onBlock?: (b: Block) => void
    inspect: (id: string, address?: string) => void
    chain: Chain
    block: Block
    trace: (id: string) => void
    watch: string[]
    toggle: (id: string) => void
  } = $props()

  let opening = $state(false),
    notice = $state('')
  import { untrack } from 'svelte'
  const start = untrack(() => initialTab)
  let tab = $state(start.startsWith('0x') ? 'Transactions' : start),
    query = $state(start.startsWith('0x') ? start : ''),
    limit = $state(60),
    sort = $state('Block order'),
    mapView = $state({ x: 0, y: 0, z: 1 })

  let filter = $state('')
  const categories = $derived(groups(chain, block.rows))
  const active = $derived(categories.find((group) => group.label === filter))
  const measured = $derived(chain === 'eth' && block.rows.every((t) => t.used && t.used > 0))
  function download() {
    const url = URL.createObjectURL(
      new Blob([blockCSV(chain, block, filtered)], { type: 'text/csv' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = chain + '-' + block.height + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const rows = $derived(new Map(block.rows.map((t) => [t.id, t])))
  function follows(t: Block['rows'][number]) {
    return (
      watch.includes(t.id) ||
      !!(t.to && watch.includes(t.to)) ||
      !!(t.from && watch.includes(t.from))
    )
  }
  const hasFollowed = $derived(watch.length > 0 && block.rows.some(follows))
  $effect(() => {
    if (tab === 'Following' && !hasFollowed) tab = 'Transactions'
  })
  const filtered = $derived.by(() => {
    const input = query.trim().toLowerCase()
    const list = block.rows.filter(
      (t) =>
        (!active || active.ids.has(t.id)) &&
        (tab !== 'Following' || follows(t)) &&
        (!input ||
          [
            t.id,
            t.selector,
            t.activity,
            chain === 'bch' ? cashName(t.activity) : '',
            t.execution,
            t.from,
            t.to,
            eth ? describe(t, $registry) : '',
          ].some((v) => v?.toLowerCase().includes(input))),
    )
    if (sort === 'Highest fee') list.sort((a, b) => b.fee - a.fee)
    if (sort === 'Largest size')
      list.sort((a, b) => (b.used || b.vsize || b.gas || 0) - (a.used || a.vsize || a.gas || 0))
    return list
  })
  const rates = $derived(block.rows.map((t) => t.fee).sort((a, b) => a - b))
  const eth = $derived(chain === 'eth')
  const link = $derived($explorer(chain, 'block', block.id, block.height))
  const maxFee = $derived(rates.at(-1) || 1)
  const bins = $derived.by(() => {
    const totals = Array(10).fill(0)
    for (const fee of rates)
      totals[Math.min(9, Math.floor((Math.log1p(fee) / Math.log1p(maxFee)) * 10))]++
    return totals
  })
  async function go(ref: string) {
    if (opening) return
    notice = ''
    opening = true
    try {
      const b = await fetchBlock(chain, ref)
      if (onBlock) onBlock(b)
      else location.assign(sharePath(chain, 'block', b.id))
    } catch {
      notice = 'Could not load that block. Please try again.'
    } finally {
      opening = false
    }
  }
  const load = $derived((100 * block.used) / block.limit)
  const confirmations = $derived(confirmationCount(block.height, block.id, head, headHash))
  const burn = $derived(executionBurn(block.baseFee, block.used))
  const total = $derived(
    block.rows.length && block.rows.every((t) => t.paid != null)
      ? amount(block.rows.reduce((s, t) => s + BigInt(t.paid!), 0n).toString(), chain)
      : '',
  )
  const parentPath = $derived(block.height > 0 ? sharePath(chain, 'block', block.parent) : '')
</script>

<div class="record drawer" role="region" aria-label="Block explorer">
  <RecordHeader {chain} kind="block" id={block.id} heading="Block" subtitle={'#' + block.height}>
    {#snippet actions()}
      <button
        aria-label="Previous block"
        title="Previous block"
        disabled={!block.height || opening}
        onclick={() => go(parentPath ? block.parent : String(block.height - 1))}
      >
        ‹
      </button>
      <button
        aria-label="Next block"
        title="Next block"
        disabled={opening || (head != null && head <= block.height)}
        onclick={() => go(String(block.height + 1))}
      >
        ›
      </button>
    {/snippet}
  </RecordHeader>
  {#if notice || opening}<p role="status" class="notice">{notice || 'Loading block…'}</p>{/if}
  <div class="recordTabs">
    {#each ['Overview', 'Transactions', 'Map', 'Stats', ...(hasFollowed ? ['Following'] : [])] as name}
      <button
        aria-pressed={tab === name}
        onclick={() => {
          if (name === 'Following' || tab === 'Following') {
            query = ''
            filter = ''
          }
          tab = name
          limit = 60
        }}
      >
        {name}
      </button>
    {/each}
  </div>
  {#if tab === 'Overview'}
    <div class="sheet dataSheet">
      <dl class="dataRows">
        <dt title="The number of this block in the chain.">Block Height</dt>
        <dd>{block.height}</dd>
        <dt title="The relay has observed this block. Confirmations include the block itself.">
          Status
        </dt>
        <dd class="inline">
          <span class="pill ok">✓ Confirmed</span>{#if confirmations}<span class="pill">
              {confirmations.toLocaleString()}
              {confirmations === 1 ? 'Confirmation' : 'Confirmations'}
            </span>{/if}
        </dd>
        <dt title="Time recorded in this block.">Timestamp</dt>
        <dd><RecordTime seconds={block.timestamp} /></dd>
        <dt title="The transactions confirmed in this block.">Transactions</dt>
        <dd class="inline">
          <button
            class="textLink"
            onclick={() => {
              query = ''
              filter = ''
              tab = 'Transactions'
            }}
          >
            {block.rows.length.toLocaleString()} transactions
          </button>
          <button
            class="micro"
            onclick={() => {
              query = ''
              filter = ''
              tab = 'Map'
            }}
          >
            View map
          </button>
        </dd>
      </dl>
      <dl class="dataRows">
        <dt class="wide">{eth ? 'Fee Recipient' : 'Mining Pool'}</dt>
        <dd class="inline accountActions">
          {#if eth && block.producer}<AddressLink
              {chain}
              address={block.producer}
              label={block.producer}
            />
            <CopyValue value={block.producer} label="fee recipient" />{:else}{block.producer ||
              'Unknown'}{/if}
        </dd>
        {#if total}<dt>{eth ? 'Execution Fees' : 'Total Fees'}</dt>
          <dd>{total}</dd>{/if}
        {#if block.difficulty != null}<dt>Difficulty</dt>
          <dd>{block.difficulty.toLocaleString()}</dd>{/if}
        {#if block.bytes != null && chain !== 'bch'}<dt>Size</dt>
          <dd>{block.bytes.toLocaleString()} bytes</dd>{/if}
      </dl>
      <dl class="dataRows">
        <dt
          title={chain === 'bch'
            ? 'Share of the 32 MB display reference. The consensus limit is adaptive.'
            : 'Used capacity as a share of the block limit.'}
        >
          {eth ? 'Gas Used' : chain === 'bch' ? 'Block Size (B)' : 'Block Weight'}
        </dt>
        <dd class="inline">
          {block.used.toLocaleString()}
          {eth || chain === 'bch' ? '' : 'WU'} <span class="muted">({load.toFixed(2)}%)</span>
          <progress aria-label="Block capacity used" value={block.used} max={block.limit}
          ></progress>
        </dd>
        <dt>{eth ? 'Gas Limit' : chain === 'bch' ? 'Reference size (B)' : 'Weight Limit'}</dt>
        <dd>{block.limit.toLocaleString()} {eth || chain === 'bch' ? '' : 'WU'}</dd>
        {#if eth && block.baseFee != null}
          <dt>Base Fee Per Gas</dt>
          <dd>{block.baseFee} Gwei</dd>
          {#if burn != null}
            <dt title="Execution base fee multiplied by gas used. Excludes blob fees.">
              Burnt Fees
            </dt>
            <dd>{amount(burn, chain)}</dd>
          {/if}
        {/if}
      </dl>
      <dl class="dataRows">
        <dt class="wide">Hash</dt>
        <dd><code>{block.id}</code> <CopyValue value={block.id} label="block hash" /></dd>
        {#if block.parent}<dt class="wide">Parent Hash</dt>
          <dd>
            {#if parentPath}<a
                {...recordLink(
                  $explorer(chain, 'block', block.parent, block.height - 1),
                  onBlock && (() => go(block.parent)),
                )}
              >
                {block.parent}
              </a>
            {:else}<code>{block.parent}</code>{/if}
            <CopyValue value={block.parent} label="parent hash" />
          </dd>{/if}
      </dl>
    </div>
  {:else if tab === 'Stats'}
    <div class="sheet">
      <dl class="dataRows">
        {#if eth}
          <dt>Distinct senders</dt>
          <dd>{new Set(block.rows.map((t) => t.from).filter(Boolean)).size.toLocaleString()}</dd>
          <dt>Receipt coverage</dt>
          <dd>{block.rows.filter((t) => t.used != null).length} / {block.rows.length}</dd>
          {#each [['User operation logs', block.rows.reduce((n, t) => n + (t.operations ?? 0), 0)], ['Transfer logs', block.rows.reduce((n, t) => n + (t.transfers ?? 0), 0)], ['Blobs', block.rows.reduce((n, t) => n + (t.blobs ?? 0), 0)], ['Authorizations', block.rows.reduce((n, t) => n + (t.authorizations ?? 0), 0)]] as [label, count]}
            {#if count}<dt>{label}</dt>
              <dd>{count.toLocaleString()}</dd>{/if}
          {/each}
        {/if}
        <dt>Median rate</dt>
        <dd>
          {rate(
            ((rates[Math.floor((rates.length - 1) / 2)] ?? 0) +
              (rates[Math.floor(rates.length / 2)] ?? 0)) /
              2,
          )}
          {unit(chain)}
        </dd>
        <dt>Highest rate</dt>
        <dd>{rate(rates.at(-1) ?? 0)} {unit(chain)}</dd>
      </dl>
      <h3>Fee distribution</h3>
      <div class="bars">
        {#each bins as n, i}<div
            style:height={Math.max(2, (n / Math.max(1, ...bins)) * 100) + '%'}
            title={n +
              ' transactions up to ' +
              rate(Math.expm1((Math.log1p(maxFee) * (i + 1)) / 10)) +
              ' ' +
              unit(chain)}
          ></div>{/each}
      </div>
      <small>Low to high · logarithmic buckets</small>
    </div>
  {:else}
    <div class="sheet">
      <div class="tableBar">
        <h3>
          {filtered.length.toLocaleString()}
          {filtered.length === 1 ? 'transaction' : 'transactions'}
        </h3>
        <div class="inline">
          <input
            class="searchIn"
            aria-label="Search this block"
            placeholder={eth
              ? 'Transaction, address or label'
              : chain.toUpperCase() + ' transaction ID'}
            bind:value={query}
            oninput={() => (limit = 60)}
          />

          <button disabled={!filtered.length} onclick={download}>CSV ↓</button>
          {#if tab !== 'Map'}<select aria-label="Sort transactions" bind:value={sort}>
              {#each ['Block order', 'Highest fee', 'Largest size'] as option}<option>
                  {option}
                </option>{/each}
            </select>{/if}
        </div>
      </div>
      {#if eth && /^0x[0-9a-f]{40}$/i.test(query.trim())}
        <button onclick={() => toggle(query.trim().toLowerCase())}>
          {watch.includes(query.trim().toLowerCase()) ? 'Unfollow address' : 'Follow address'}
        </button>

        <AddressLink {chain} address={query.trim()} label="Address history →" />
      {/if}
      {#if categories.length}
        <div class="chips inline" aria-label="Filter by observed activity">
          {#each categories as option}<button
              aria-pressed={filter === option.label}
              onclick={() => {
                filter = filter === option.label ? '' : option.label
                limit = 60
              }}
            >
              {option.label} · {option.ids.size}
            </button>{/each}
        </div>
        <small>Transaction counts by observed activity. Categories can overlap.</small>
      {/if}
      {#if tab === 'Map'}
        {#if block.rows.length}<div class="map">
            <BusInterior
              bind:view={mapView}
              {chain}
              ids={block.rows.map((t) => t.id)}
              matches={filtered.map((t) => t.id)}
              {rows}
              confirmed
              {measured}
              {trace}
              inspect={(id) => inspect(id)}
              price={(r) => r.fee}
              {watch}
              load={block.used / block.limit}
            />
          </div>{:else}<p>Empty block</p>{/if}
      {:else}
        <div class="scrollTable">
          <table aria-label="Transactions in block">
            <thead>
              <tr>
                <th>Transaction Hash</th><th>{eth ? 'Method' : 'Activity'}</th>
                {#if eth}<th>From</th><th>To</th>{:else}<th>
                    {chain === 'bch' ? 'Size (B)' : 'Virtual Size (vB)'}
                  </th>{/if}
                <th>{eth ? 'Value' : 'Output Total'} ({chain.toUpperCase()})</th><th>
                  {eth ? 'Gas Price' : 'Fee Rate'} ({unit(chain)})
                </th><th>Txn Fee ({chain.toUpperCase()})</th>
              </tr>
            </thead>
            <tbody>
              {#each filtered.slice(0, limit) as row (row.id)}
                <tr class="row">
                  <td data-label="Transaction Hash">
                    <TransactionLink {chain} id={row.id} {inspect} followed={follows(row)} />
                  </td>
                  <td data-label={eth ? 'Method' : 'Activity'}>
                    <span class={{ pill: true, failed: row.execution === 'Reverted' }}>
                      {row.execution === 'Reverted' ? '× ' : ''}{eth
                        ? describe(row, $registry)
                        : row.id === block.rows[0]?.id
                          ? 'Coinbase'
                          : chain === 'bch'
                            ? cashName(row.activity)
                            : row.activity || 'Transfer'}
                    </span>
                  </td>
                  {#if eth}
                    <td data-label="From">
                      {#if row.from}<AddressLink {chain} address={row.from} />{:else}—{/if}
                    </td>
                    <td data-label="To">
                      {#if row.to}<AddressLink {chain} address={row.to} />{:else}Contract creation{/if}
                    </td>
                  {:else}<td data-label={chain === 'bch' ? 'Size (B)' : 'Virtual Size (vB)'}>
                      {row.vsize ?? '—'}
                    </td>{/if}
                  <td
                    data-label={(eth ? 'Value' : 'Output Total') + ' (' + chain.toUpperCase() + ')'}
                  >
                    {amount(row.amount, chain, false)}
                  </td>
                  <td data-label={(eth ? 'Gas Price' : 'Fee Rate') + ' (' + unit(chain) + ')'}>
                    {rate(row.fee)}
                  </td>
                  <td data-label={'Txn Fee (' + chain.toUpperCase() + ')'}>
                    {row.paid ? amount(row.paid, chain, false) : '—'}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if filtered.length > limit}<button onclick={() => (limit += 100)}>
            Show more
          </button>{/if}{/if}
      {#if !filtered.length && query.trim()}<p class="note">No match in this block.</p>
        {#if /^(0x)?[0-9a-f]{64}$/i.test(query.trim())}<button
            onclick={() =>
              lookup((eth ? '0x' : '') + query.trim().toLowerCase().replace(/^0x/, ''))}
          >
            Look up transaction →
          </button>{/if}
      {/if}
    </div>
  {/if}
  <div class="recordBottom">
    <span>Source · {provider}</span>
    {#if link !== location.pathname}<a href={link} target="_blank" rel="noreferrer">
        View in explorer ↗
      </a>{/if}
  </div>
</div>

<style>
  .map {
    margin-top: 16px;
    background: var(--paper);
    border: 1px solid var(--rule);
    color: var(--ink);
    border-radius: 10px;
    padding: 12px;
  }
  .chips {
    margin: 12px 0 5px;
  }
  .scrollTable {
    margin-top: 12px;
  }
  .dataRows progress {
    --accent: var(--primary);
    width: 94px;
    margin: 0;
  }
  .bars {
    display: flex;
    align-items: end;
    gap: 5px;
    height: 140px;
    margin: 20px 0 10px;
  }
  .bars div {
    background: var(--link);
    border-radius: 4px 4px 0 0;
    flex: 1;
  }
  h3 {
    font-weight: 600;
  }
</style>
