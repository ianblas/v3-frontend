<script lang="ts">
  import { registry } from './contracts'
  import AddressLink from './AddressLink.svelte'
  import { decimal, decodeLog, zero, tokenDeltas } from './receipts.mjs'
  import { amount, short } from './live'
  type Log = { address: string; topics: string[]; data: string; logIndex: string }
  export type Envelope = {
    type?: string
    chainId?: string
    input?: string
    logs?: Log[]
    blobVersionedHashes?: string[]
    authorizationList?: { address: string; nonce: string; chainId: string }[]
    blobGasUsed?: string
    blobGasPrice?: string
    effectiveGasPrice?: string
    baseFeePerGas?: string
    used?: number
    height?: number
  }
  let { tx }: { tx: Envelope } = $props()
  const events = $derived(
    (tx.logs ?? []).map((log) => ({ log, event: decodeLog(log) })).filter((r) => r.event),
  )
  const operations = $derived(events.filter((r) => r.event?.hash))
  let onlyOps = $state(false)
  const shown = $derived(onlyOps && operations.length ? operations : events)
  const flows = $derived(tokenDeltas(events))
  let net = $state(false)
  let limit = $state(2)
</script>

{#if events.length}
  <div class="flow">
    <h4>Token &amp; Account Activity ({events.length})</h4>
    <small>Decoded from receipt logs. Issuers and token labels can be unverified.</small>
    {#if flows.length || operations.length}
      <div class="inline flowTabs">
        <button
          aria-pressed={!net && !onlyOps}
          onclick={() => {
            net = false
            onlyOps = false
          }}
        >
          Event order
        </button>
        {#if operations.length}<button
            aria-pressed={onlyOps}
            onclick={() => {
              net = false
              onlyOps = true
            }}
          >
            User operations · {operations.length}
          </button>{/if}
        {#if flows.length}<button
            aria-pressed={net}
            onclick={() => {
              net = true
              onlyOps = false
            }}
          >
            Net by address
          </button>{/if}
      </div>
    {/if}
    {#if net && flows.length}
      <small>ERC-20 transfer logs only. Excludes approvals, native fees and NFTs.</small>
      {#each flows.slice(0, limit) as account}
        <div class="movement">
          <AddressLink chain="eth" address={account.address} />
          {#each account.changes as change}
            <div class="line">
              <AddressLink
                chain="eth"
                address={change.token}
                label={$registry[change.token]?.name}
              />
              <strong class={{ out: !change.positive }}>
                {change.positive ? '+' : '−'}{decimal(
                  change.value,
                  $registry[change.token]?.decimals,
                )}
              </strong>
            </div>
          {/each}
        </div>
      {/each}
      {#if flows.length > limit}<button onclick={() => (limit += 20)}>More addresses</button>{/if}
    {:else}
      {#each shown.slice(0, limit) as { event: e, log }}
        {#if e}
          {const entry = $derived($registry[log.address])}
          <div class="movement">
            <div class="line">
              <b>
                {e.kind}{e.kind.includes('ransfer') || e.kind.includes('1155')
                  ? e.from === zero
                    ? ' · Mint'
                    : e.to === zero
                      ? ' · Burn'
                      : ''
                  : ''}
              </b>
              {#if e.hash}<strong>{e.success ? 'Succeeded' : 'Failed'}</strong>
              {:else if e.token != null}<strong>#{e.token}{e.value ? ' × ' + e.value : ''}</strong>
              {:else if e.value}<strong title={e.value + ' raw units'}>
                  {e.kind === 'Approval' && e.value === String((1n << 256n) - 1n)
                    ? 'Maximum allowance'
                    : decimal(e.value, entry?.decimals)}
                  {entry?.name ?? ''}
                </strong>{/if}
            </div>
            <div class="line">
              <AddressLink chain="eth" address={e.from} />{#if e.hash}{#if e.to !== zero}
                  Paymaster <AddressLink chain="eth" address={e.to} />{:else}
                  No paymaster{/if}{:else}
                → <AddressLink chain="eth" address={e.to} />{/if}
            </div>
            {#if e.hash}<p>{amount(e.cost!, 'eth')} · {e.gas} gas</p>
              <details>
                <summary>Operation {short(e.hash)}</summary><code>{e.hash}</code>
                <p>Nonce {e.nonce}</p>
              </details>{/if}
            {#if e.items}<details>
                <summary>{e.items.length} token IDs</summary>{#each e.items as item}<p>
                    #{item.token} × {item.value}
                  </p>{/each}
              </details>{/if}
            <small>
              Log {Number(log.logIndex)} · Emitter <AddressLink
                chain="eth"
                address={log.address}
                label={entry?.name}
              />
            </small>
          </div>
        {/if}
      {/each}
      {#if shown.length > limit}<button onclick={() => (limit += 20)}>
          Show more events ({shown.length - limit} remaining)
        </button>{/if}{/if}
  </div>
{/if}

<style>
  .flow h4 {
    margin: 0 0 5px;
  }
  .flow {
    padding: 14px 0;
    border-top: 1px solid var(--rule);
  }
  .flowTabs,
  .line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .flowTabs {
    margin: 12px 0;
  }
  .movement {
    padding: 8px 0;
    display: grid;
    gap: 6px;
    align-items: center;
  }
  .movement + .movement {
    border-top: 1px dashed var(--rule);
  }
  .line {
    justify-content: space-between;
  }
  strong {
    color: var(--good);
  }
  .out {
    color: var(--bad);
  }
  @container record (min-width:960px) {
    .movement {
      grid-template-columns: 1fr 1fr;
      column-gap: 32px;
    }
    .movement small {
      grid-column: 1/-1;
    }
  }
</style>
