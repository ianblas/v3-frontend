<script lang="ts">
  import { explorer, recordLink, useTxStreet } from './explorerPreference.mjs'
  import { relayBase } from './relayBase.mjs'
  import { refreshWhileVisible } from './refresh'
  import AddressLink from './AddressLink.svelte'
  import { decodeLog, decimal } from './receipts.mjs'
  import Outputs from './Outputs.svelte'
  import History from './History.svelte'
  import CurrentUSD from './CurrentUSD.svelte'
  import RecordHeader from './RecordHeader.svelte'
  import CopyValue from './CopyValue.svelte'
  import TransactionLink from './TransactionLink.svelte'
  import { blockAge } from './recentBlocks.mjs'
  import { fetchBlock } from './live'
  import { sharePath } from './sharing.mjs'
  import { onMount } from 'svelte'
  import { amount, short, type Block } from './live'
  import type { Chain } from './features'
  import type { Pool } from './mempool'
  import { registry } from './contracts'
  import ProjectLogo from './ProjectLogo.svelte'
  import { hashFor } from './search.mjs'
  type Row = {
    id: string
    height?: number
    amount?: string
    from?: string
    to?: string
    delta?: string
    blockHash?: string
    paid?: string
    timestamp?: number
    selector?: string
    execution?: string
  }
  type Summary = {
    address: string
    balance: string
    received?: string
    spent?: string
    pendingDelta?: string
    unspent?: number
    codeBytes?: number
    delegate?: string
    nonce?: number
    confirmed?: number
    pending?: number
    recent?: Row[]
  }
  let {
    chain,
    address,
    history,
    pool,
    visible,
    followed,
    toggle,
    inspect,
    project,
    onBlock,
  }: {
    chain: Chain
    address: string
    history: Block[]
    pool: Pool | null
    visible: boolean
    followed: boolean
    toggle: () => void
    inspect: (id: string) => void
    project?: () => void
    onBlock?: (b: Block) => void
  } = $props()
  const eth = $derived(chain === 'eth')
  const entry = $derived(eth ? $registry[address] : undefined)
  let data = $state.raw<Summary>(),
    loading = $state(false),
    failed = $state(false),
    retry = $state(0),
    tab = $state('Transactions'),
    indexed = $state(false),
    query = $state(''),
    blockNotice = $state('')
  onMount(() => {
    if (!eth) return
    const stop = new AbortController()
    fetch(relayBase + '/capabilities', { signal: stop.signal })
      .then((r) => r.json())
      .then((d) => (indexed = !!d.modules?.includes('eth-history')))
      .catch(() => {})
    return () => stop.abort()
  })
  let observed = $state.raw<{
    blocks: number
    pool?: string
    recent: Row[]
    truncated?: boolean
    events?: {
      id: string
      height: number
      log: { address: string; topics: string[]; data: string }
    }[]
  }>()
  let updated = $state(0)
  $effect(() => {
    if (!visible || !eth) return
    return refreshWhileVisible(async (signal) => {
      try {
        const r = await fetch(relayBase + '/head/eth?address=' + address, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
        })
        if (!r.ok) throw Error()
        const d = await r.json()
        if (
          !Array.isArray(d.recent) ||
          d.recent.some((t: Row) => !t.id || hashFor('eth', t.id) !== t.id)
        )
          throw Error()
        if (!signal.aborted) observed = d
      } catch {
        if (!signal.aborted) observed = undefined
      }
    }, 12000)
  })
  let eventLimit = $state(6)
  const events = $derived(
    (observed?.events ?? []).flatMap((row) => {
      const e = decodeLog(row.log)
      if (!e || !row.id || hashFor('eth', row.id) !== row.id) return []
      const token = $registry[row.log.address]
      const value =
        e.kind === 'Approval' && e.value === String((1n << 256n) - 1n)
          ? 'Maximum allowance'
          : e.token != null
            ? '#' + e.token + (e.value ? ' × ' + e.value : '')
            : e.value != null
              ? decimal(e.value, token?.decimals)
              : e.cost
                ? amount(e.cost, 'eth')
                : e.items
                  ? e.items.length + ' IDs'
                  : ''
      const direction =
        e.from === address
          ? e.hash
            ? 'Sender'
            : 'From'
          : e.to === address
            ? e.hash
              ? 'Paymaster'
              : 'To'
            : 'Emitter'
      return [{ ...row, e, value, direction, asset: token?.name || short(row.log.address) }]
    }),
  )
  let limit = $state(25)
  const matches = (t: { from?: string; to?: string }) =>
    t.from?.toLowerCase() === address || t.to?.toLowerCase() === address
  function movement(t: Row) {
    if (t.delta != null)
      return (t.delta.startsWith('-') ? '−' : '+') + amount(t.delta.replace(/^-/, ''), chain)
    return ''
  }
  const pending = $derived(eth ? (pool?.rows.filter(matches) ?? []) : [])
  const activity = $derived.by<Row[]>(() => {
    if (!eth) return data?.recent ?? []
    if (observed) {
      const confirmed = observed.recent.filter((t) => t.height != null)
      if (!pool)
        return project
          ? confirmed
          : [...observed.recent].sort((a, b) => Number(!!a.height) - Number(!!b.height))
      const included = new Set(confirmed.map((t) => t.id))
      return [...pending.filter((t) => !included.has(t.id)), ...confirmed]
    }
    return [
      ...pending,
      ...history.flatMap((b) =>
        b.rows
          .filter(matches)
          .map((t) => ({ ...t, height: b.height, blockHash: b.id, timestamp: b.timestamp })),
      ),
    ]
  })
  $effect(() => {
    if (!visible) return
    const refresh = retry
    return refreshWhileVisible(
      async (signal) => {
        loading = true
        failed = false
        try {
          const r = await fetch(
            relayBase + '/address/' + chain + '/' + address + (eth ? '?code=1' : ''),
            {
              signal: AbortSignal.any([signal, AbortSignal.timeout(26000)]),
              cache: refresh ? 'reload' : 'default',
            },
          )
          if (!r.ok) throw Error()
          const result: Summary = await r.json()
          if (
            result.address !== address ||
            typeof result.balance !== 'string' ||
            !/^\d+$/.test(result.balance) ||
            (result.recent != null &&
              (!Array.isArray(result.recent) ||
                result.recent.some((t) => !t.id || hashFor(chain, t.id) !== t.id)))
          )
            throw Error()
          if (!signal.aborted) {
            data = result
            updated = Date.now()
          }
        } catch {
          if (!signal.aborted) failed = true
        } finally {
          if (!signal.aborted) loading = false
        }
      },
      eth ? 30000 : 60000,
    )
  })

  const hasTimes = $derived(activity.some((t) => t.timestamp))
  const hasFees = $derived(activity.some((t) => t.paid != null))
  const hasMethods = $derived(eth && activity.some((t) => t.selector))
  let now = $state(Date.now())
  $effect(() => {
    if (!visible || !hasTimes) return
    now = Date.now()
    const id = setInterval(() => (now = Date.now()), 10000)
    return () => clearInterval(id)
  })
  function method(t: Row) {
    if (!t.to) return 'Contract creation'
    if (t.selector === 'empty') return 'Transfer'
    return t.selector || '—'
  }
  const filtered = $derived(
    activity.filter(
      (t) =>
        !query.trim() ||
        [t.id, t.from, t.to, String(t.height ?? 'pending')].some((s) =>
          s?.toLowerCase().includes(query.trim().toLowerCase()),
        ),
    ),
  )
  async function visit(height: number, hash?: string) {
    blockNotice = 'Opening block…'
    try {
      const b =
        history.find((b) => (hash ? b.id === hash : b.height === height)) ??
        (await fetchBlock(chain, hash || String(height)))
      if (onBlock) onBlock(b)
      else location.assign(sharePath(chain, 'block', b.id))
      blockNotice = ''
    } catch {
      blockNotice = 'Could not load the selected block.'
    }
  }
</script>

<article class="record addressCard" aria-label="Address details">
  <RecordHeader
    {chain}
    kind="address"
    id={address}
    heading={data?.codeBytes && !data.delegate ? 'Contract' : 'Address'}
  >
    {#snippet decoration()}{#if entry}<ProjectLogo {address} size={36} />{:else}<img
          src={'/art/' + chain + '.png'}
          width="29"
          height="29"
          alt=""
        />{/if}{/snippet}
    {#snippet actions()}
      {#if eth}<button aria-pressed={followed} onclick={toggle}>
          {followed ? '★ Following' : '☆ Follow'}
        </button>{/if}
    {/snippet}
  </RecordHeader>
  <div class="addressLine inline">
    <div class="hashLine"><code>{address}</code><CopyValue value={address} label="address" /></div>
    {#if entry}<span class="pill" title={entry.source + ' · Labels are unverified'}>
        {entry.name} · {entry.category}
      </span>
      {#if project}<button class="textLink" onclick={project}>View project activity →</button>{/if}
    {/if}
  </div>
  {#if failed}<div class="notice" role="status">
      {data
        ? 'Showing last loaded balance.'
        : 'Address data unavailable. Check the address and network.'}
      <button onclick={() => retry++}>Try again</button>
    </div>{/if}
  <div class="cards">
    <div class="sheet">
      <h3>Overview</h3>
      <div class="metric">
        <small>{chain.toUpperCase()} Balance</small>
        <strong class="balance">
          {data ? amount(data.balance, chain) : loading ? 'Loading…' : '—'}
        </strong>
        {#if visible && data}<CurrentUSD {chain} raw={data.balance} />{/if}
      </div>
      {#if data?.received != null && data.spent != null}
        <div class="metric">
          <small>Received / Spent</small>{amount(data.received, chain)} / {amount(
            data.spent,
            chain,
          )}
        </div>
      {:else}
        <div class="metric">
          <small>Network</small>{chain === 'eth'
            ? 'Ethereum'
            : chain === 'btc'
              ? 'Bitcoin'
              : 'Litecoin'}
        </div>
      {/if}
    </div>
    <div class="sheet">
      <h3>More Info</h3>
      {#if eth}
        <div class="metric">
          <small>Account Type</small>
          {data?.codeBytes == null
            ? 'Unavailable'
            : data.delegate
              ? 'Delegated account'
              : data.codeBytes
                ? 'Contract · ' + data.codeBytes.toLocaleString() + ' bytes'
                : 'No deployed code'}
          {#if data?.delegate}<AddressLink {chain} address={data.delegate} />{/if}
        </div>
        <div class="metric"><small>Account Nonce</small>{data?.nonce?.toLocaleString() ?? '—'}</div>
      {:else}
        <div class="metric">
          <small>Confirmed Transactions</small>{data?.confirmed?.toLocaleString() ?? '—'}
        </div>
        <div class="metric">
          <small>Unspent Outputs</small>{data?.unspent?.toLocaleString() ?? '—'}
        </div>
      {/if}
    </div>
    <div class="sheet">
      <h3>Street Activity</h3>
      <div class="metric">
        <small>Pending Transactions</small>
        {eth
          ? pool || (!project && observed?.pool)
            ? activity.filter((t) => t.height == null).length.toLocaleString()
            : 'Feed unavailable'
          : (data?.pending?.toLocaleString() ?? '—')}
      </div>
      {#if eth}
        <div class="metric">
          <small>Recent Blocks Observed</small>{observed?.blocks ?? (history.length || '—')}
        </div>
      {:else}
        <div class="metric">
          <small>Pending Change</small>{data?.pendingDelta
            ? (data.pendingDelta.startsWith('-') ? '−' : '+') +
              amount(data.pendingDelta.replace(/^-/, ''), chain)
            : '—'}
        </div>
      {/if}
    </div>
  </div>
  <div class="recordTabs">
    {#each ['Transactions', ...(eth ? ['Token & Account Events', ...(indexed ? ['Indexed History'] : [])] : ['Unspent Outputs'])] as name}
      <button aria-pressed={tab === name} onclick={() => (tab = name)}>{name}</button>
    {/each}
  </div>
  <div class="sheet">
    {#if blockNotice}<p class="notice" role="status">{blockNotice}</p>{/if}
    {#if tab === 'Transactions'}
      <div class="tableBar">
        <div>
          <h3>Recent Transactions ({filtered.length.toLocaleString()})</h3>
          {#if eth}<small>
              Direct activity in {observed?.blocks || history.length} observed blocks{pool ||
              (!project && observed?.pool)
                ? ' and the pending pool'
                : ''}.
            </small>{/if}
        </div>
        <input
          class="searchIn"
          placeholder={eth ? 'Filter by hash, address or block' : 'Filter by hash or block'}
          aria-label="Filter recent transactions"
          bind:value={query}
          oninput={() => (limit = 25)}
        />
      </div>
      <div class="scrollTable">
        <table aria-label="Recent transactions">
          <thead>
            <tr>
              <th>Transaction Hash</th>{#if hasMethods}<th>Method</th>{/if}<th>
                Block
              </th>{#if hasTimes}<th>Age</th>{/if}{#if eth}<th>From</th><th>Direction</th><th>
                  To
                </th>{/if}<th>{eth ? 'Value' : 'Net Change'}</th>{#if hasFees}<th>
                  Txn Fee
                </th>{/if}<th>Status</th>
            </tr>
          </thead>
          <tbody>
            {#each filtered.slice(0, limit) as t}
              {const outgoing = $derived(t.from?.toLowerCase() === address)}
              {const self = $derived(outgoing && t.to?.toLowerCase() === address)}
              <tr>
                <td data-label="Transaction Hash">
                  <TransactionLink {chain} id={t.id} {inspect} />
                </td>
                {#if hasMethods}<td data-label="Method">
                    <span class="pill">{method(t)}</span>
                  </td>{/if}
                <td data-label="Block">
                  {#if t.height != null}
                    {#if t.blockHash && sharePath(chain, 'block', t.blockHash)}
                      <a
                        {...recordLink(
                          $explorer(chain, 'block', t.blockHash, t.height),
                          onBlock && (() => visit(t.height!, t.blockHash)),
                        )}
                      >
                        {t.height}
                      </a>
                    {:else}
                      {#if $useTxStreet}<button class="textLink" onclick={() => visit(t.height!)}>
                          {t.height}
                        </button>
                      {:else}<a
                          {...recordLink($explorer(chain, 'block', String(t.height)), undefined)}
                        >
                          {t.height}
                        </a>{/if}
                    {/if}
                  {:else}—{/if}
                </td>
                {#if hasTimes}<td
                    data-label="Age"
                    title={t.timestamp ? new Date(t.timestamp * 1000).toUTCString() : undefined}
                  >
                    {t.timestamp ? blockAge(t.timestamp, now) : '—'}
                  </td>{/if}
                {#if eth}
                  <td data-label="From">
                    {#if outgoing}{short(address)}{:else if t.from}<AddressLink
                        {chain}
                        address={t.from}
                      />{:else}—{/if}
                  </td>
                  <td data-label="Direction">
                    <span class={{ pill: true, ok: !outgoing, warn: outgoing && !self }}>
                      {self ? 'SELF' : outgoing ? 'OUT' : 'IN'}
                    </span>
                  </td>
                  <td data-label="To">
                    {#if t.to === address}{short(address)}{:else if t.to}<AddressLink
                        {chain}
                        address={t.to}
                      />{:else}Contract creation{/if}
                  </td>
                {/if}
                <td data-label={eth ? 'Value' : 'Net Change'}>
                  {eth
                    ? (t.amount ? amount(t.amount, chain) : '—') +
                      (t.execution === 'Success' ? '' : ' requested')
                    : movement(t) || '—'}
                </td>
                {#if hasFees}<td data-label="Txn Fee">
                    {t.paid != null ? amount(t.paid, chain) : '—'}
                  </td>{/if}
                <td data-label="Status">
                  <span
                    class={{
                      pill: true,
                      ok: t.execution === 'Success',
                      warn: t.height == null,
                      failed: t.execution === 'Reverted',
                    }}
                  >
                    {t.height == null ? 'Pending' : t.execution || 'Included'}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if !filtered.length}
        <p class="empty">
          {query
            ? 'No matches.'
            : eth && !observed && !history.length
              ? 'Waiting for recent activity from the relay.'
              : !eth && !data?.recent
                ? 'Transaction history unavailable.'
                : 'No transactions in this view.'}
        </p>
      {/if}
      {#if filtered.length > limit}<button onclick={() => (limit += 50)}>Show more</button>{/if}
    {:else if tab === 'Token & Account Events'}
      <h3>Token &amp; Account Events ({events.length}{observed?.truncated ? '+' : ''})</h3>
      {#if observed}
        <p class="muted">
          Matching logs in {observed.blocks} recent blocks. Coverage depends on available receipts.{observed.truncated
            ? ' Results limited.'
            : ''}
        </p>
        <div class="scrollTable">
          <table aria-label="Token and account events">
            <thead>
              <tr>
                <th>Transaction Hash</th><th>Event</th><th>Block</th><th>Role</th><th>
                  Emitter
                </th><th>Amount / ID</th>
              </tr>
            </thead>
            <tbody>
              {#each events.slice(0, eventLimit) as row}
                <tr>
                  <td data-label="Transaction Hash">
                    <TransactionLink {chain} id={row.id} {inspect} />
                  </td>
                  <td data-label="Event">{row.e.kind}</td>
                  <td data-label="Block">
                    <button class="textLink" onclick={() => visit(row.height)}>{row.height}</button>
                  </td>
                  <td data-label="Role">{row.direction}</td>
                  <td data-label="Emitter">
                    <AddressLink {chain} address={row.log.address} label={row.asset} />
                  </td>
                  <td data-label="Amount / ID">{row.value || '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if !events.length}<p class="empty">No matching events in this view.</p>{/if}
        {#if events.length > eventLimit}<button onclick={() => (eventLimit += 20)}>
            More events
          </button>{/if}
      {:else}<p class="empty">Recent logs unavailable.</p>{/if}
    {:else if tab === 'Indexed History'}
      <History {address} {visible} {inspect} />
    {:else}
      <Outputs {address} {visible} {inspect} {chain} />
    {/if}
  </div>
  <div class="recordBottom">
    <span>
      {updated ? 'Balance updated ' + new Date(updated).toLocaleTimeString() : ''}{entry
        ? ' · ' + entry.source + ' · Labels are unverified'
        : ''}
    </span>
    {#if $explorer(chain, 'address', address) !== location.pathname}<a
        href={$explorer(chain, 'address', address)}
        target="_blank"
        rel="noreferrer"
      >
        View in explorer ↗
      </a>{/if}
  </div>
</article>

<style>
  .addressLine {
    margin: 0 0 var(--gap);
    font-size: 1.07em;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--gap);
    margin-bottom: calc(var(--gap) * 1.4);
  }
  .record .cards .sheet {
    margin: 0;
  }
  .metric {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    margin-top: 15px;
  }
  .record .metric small {
    font-size: 11px;
    letter-spacing: 0.35px;
    text-transform: uppercase;
    font-weight: 500;
  }
  .balance {
    font-weight: 550;
  }
  @container record (max-width:460px) {
    .balance {
      font-size: 12px;
    }
    .addressLine {
      font-size: 13px;
    }
  }
  @container record (max-width:760px) {
    .cards {
      grid-template-columns: 1fr;
    }
    .record .cards .sheet {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      gap: 6px 12px;
      padding: 11px 13px;
    }
    h3 {
      grid-column: 1/-1;
    }
    .metric {
      margin-top: 2px;
    }
    .record .metric small {
      font-size: 10px;
    }
  }
</style>
