<script lang="ts">
  import { relayBase } from './relayBase.mjs'
  import { refreshWhileVisible } from './refresh'
  import { hashFor } from './search.mjs'
  import TransactionLink from './TransactionLink.svelte'
  import { amount } from './live'
  import type { Chain } from './features'
  let {
    chain,
    address,
    visible,
    inspect,
  }: { chain: Chain; address: string; visible: boolean; inspect: (id: string) => void } = $props()
  type Output = {
    txid: string
    vout: number
    value: number
    status: { confirmed: boolean; block_height?: number }
  }
  let rows = $state.raw<Output[]>(),
    failed = $state(false),
    limit = $state(10)
  $effect(() => {
    if (!visible) return
    return refreshWhileVisible(async (signal) => {
      try {
        const res = await fetch(relayBase + '/' + chain + '/utxos/' + address, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
        })
        if (!res.ok) throw Error()
        const result = await res.json()
        if (
          !Array.isArray(result) ||
          result.some(
            (t) =>
              !t.txid ||
              hashFor(chain, t.txid) !== t.txid ||
              !Number.isSafeInteger(t.vout) ||
              !Number.isSafeInteger(t.value) ||
              typeof t.status?.confirmed !== 'boolean',
          )
        )
          throw Error()
        if (!signal.aborted) {
          rows = result.sort((a, b) => b.value - a.value)
          failed = false
        }
      } catch {
        if (!signal.aborted) failed = true
      }
    }, 60000)
  })
</script>

<h3>Unspent Outputs {rows ? '· ' + rows.length : ''}</h3>
{#if failed}<p class="notice">
    Output list unavailable. {rows ? 'Showing last result.' : ''}
  </p>{:else if !rows}<p>Loading outputs…</p>{/if}
{#if rows}
  <p class="muted">Provider view including pending activity · Largest first</p>
  <div class="scrollTable">
    <table aria-label="Unspent outputs">
      <thead>
        <tr><th>Transaction Hash</th><th>Output Index</th><th>Block</th><th>Value</th></tr>
      </thead>
      <tbody>
        {#each rows.slice(0, limit) as row}
          <tr>
            <td data-label="Transaction Hash">
              <TransactionLink {chain} id={row.txid} {inspect} />
            </td>
            <td data-label="Output Index">{row.vout}</td>
            <td data-label="Block">
              {row.status.confirmed ? (row.status.block_height ?? 'Confirmed') : 'Pending'}
            </td>
            <td data-label="Value">{amount(String(row.value), chain)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if !rows.length}<p class="empty">No unspent outputs reported.</p>{/if}
  {#if rows.length > limit}<button onclick={() => (limit += 25)}>Show more</button>{/if}
{/if}
