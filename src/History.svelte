<script lang="ts">
  import { relayBase } from './relayBase.mjs'
  import { refreshWhileVisible } from './refresh'
  import { short, amount } from './live'
  import { decimal } from './receipts.mjs'
  import { hashFor } from './search.mjs'
  import AddressLink from './AddressLink.svelte'
  import TransactionLink from './TransactionLink.svelte'
  let {
    address,
    visible,
    inspect,
  }: { address: string; visible: boolean; inspect: (id: string) => void } = $props()
  type Row = {
    hash: string
    from: string
    to: string
    timeStamp: string
    blockNumber: string
    contractAddress: string
    tokenSymbol: string
    tokenID: string
    tokenDecimal: string
    value: string
    isError: string
  }
  const kinds = {
    transactions: 'Transactions',
    tokens: 'ERC-20',
    nfts: 'ERC-721',
    internal: 'Internal',
  }
  let kind = $state('transactions'),
    page = $state(1),
    rows = $state.raw<Row[]>(),
    failed = $state(false),
    retry = $state(0)
  function select(k: string, n: number) {
    rows = undefined
    kind = k
    page = n
    failed = false
  }
  $effect(() => {
    if (!visible || !kind) return
    const url = relayBase + '/history/eth/' + address + '/' + kind + '?page=' + page
    const attempt = retry
    return refreshWhileVisible(async (signal) => {
      try {
        const res = await fetch(url, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
          cache: attempt ? 'reload' : 'default',
        })
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!Array.isArray(data) || data.some((t) => hashFor('eth', t.hash) !== t.hash))
          throw Error()
        if (!signal.aborted) {
          rows = data
          failed = false
        }
      } catch {
        if (!signal.aborted) failed = true
      }
    }, 75000)
  })
</script>

<div class="tableBar">
  <h3>Indexed History · Etherscan</h3>
  <div class="inline">
    {#each Object.entries(kinds) as [k, label]}<button
        aria-pressed={kind === k}
        onclick={() => select(k, 1)}
      >
        {label}
      </button>{/each}
  </div>
</div>
{#if failed}<p class="notice">
    History unavailable or rate limited. {rows ? 'Showing last result.' : ''}<button
      onclick={() => retry++}
    >
      Retry
    </button>
  </p>
{:else if !rows}<p>Loading history…</p>{/if}
{#if rows}
  <div class="scrollTable">
    <table aria-label="Indexed transactions">
      <thead>
        <tr>
          <th>Transaction Hash</th><th>Block</th><th>Date</th><th>From</th><th>To</th><th>
            Value
          </th>{#if kind === 'tokens' || kind === 'nfts'}<th>Contract</th>{/if}
        </tr>
      </thead>
      <tbody>
        {#each rows as row}
          <tr>
            <td data-label="Transaction Hash">
              <TransactionLink chain="eth" id={row.hash} {inspect} />{row.isError === '1'
                ? ' · Failed'
                : ''}
            </td>
            <td data-label="Block">{row.blockNumber}</td>
            <td data-label="Date">{new Date(+row.timeStamp * 1000).toLocaleString()}</td>
            <td data-label="From">
              {#if row.from.toLowerCase() === address}{short(address)}{:else}<AddressLink
                  chain="eth"
                  address={row.from}
                />{/if}
            </td>
            <td data-label="To">
              {#if row.to.toLowerCase() === address}{short(
                  address,
                )}{:else if row.to || row.contractAddress}<AddressLink
                  chain="eth"
                  address={row.to || row.contractAddress}
                />{:else}Contract creation{/if}
            </td>
            <td data-label="Value">
              {kind === 'tokens'
                ? decimal(
                    row.value,
                    row.tokenDecimal === '' ? undefined : Number(row.tokenDecimal),
                  ) +
                  ' ' +
                  row.tokenSymbol
                : kind === 'nfts'
                  ? row.tokenSymbol + ' #' + row.tokenID
                  : amount(row.value, 'eth')}
            </td>
            {#if kind === 'tokens' || kind === 'nfts'}<td data-label="Contract">
                <AddressLink chain="eth" address={row.contractAddress} />
              </td>{/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if !rows.length}<p class="empty">No results on this page.</p>{/if}
  <div class="inline">
    <button disabled={page === 1} onclick={() => select(kind, page - 1)}>Previous</button> Page {page}
    <button disabled={page >= 100 || rows.length < 25} onclick={() => select(kind, page + 1)}>
      Next
    </button>
  </div>
{/if}
