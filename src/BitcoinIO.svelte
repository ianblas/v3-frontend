<script lang="ts">
  import { relayBase } from './relayBase.mjs'
  import AddressLink from './AddressLink.svelte'
  import { amount } from './live'
  import type { Chain } from './features'
  let { id, chain, details = false }: { id: string; chain: Chain; details?: boolean } = $props()
  type Output = { scriptpubkey_address?: string; value: number }
  let groups = $state.raw<(Output | null)[][]>([]),
    error = $state(''),
    busy = $state(false)
  let fee = $state(0),
    vsize = $state(0),
    height = $state(0)
  let limit = $state(6)
  async function load() {
    busy = true
    error = ''
    try {
      const res = await fetch(relayBase + '/' + chain + '/tx/' + id, {
        signal: AbortSignal.timeout(14000),
      })
      if (!res.ok) throw Error()
      const data = await res.json()
      fee = data.fee
      vsize = Math.ceil(data.weight / 4)
      height = data.status?.block_height || 0
      groups = [data.vin.map((input: { prevout: Output | null }) => input.prevout), data.vout]
    } catch {
      error = 'Could not load address data.'
    } finally {
      busy = false
    }
  }
</script>

{#if !groups.length}<button disabled={busy} onclick={load}>
    {busy ? 'Loading…' : 'Load inputs and outputs'}
  </button><small>{error}</small>
{:else}
  {#if details && vsize}
    <div>Fee <b>{fee.toLocaleString()} {chain === 'ltc' ? 'lit' : 'sat'}</b></div>
    <div>Virtual size <b>{vsize} vB</b></div>
    <div>
      Fee rate <b>{Number((fee / vsize).toPrecision(4))} {chain === 'ltc' ? 'lit' : 'sat'}/vB</b>
    </div>
    {#if height}<div>Confirmed in block <b>#{height}</b></div>{/if}
  {/if}
  {#each groups as rows, i}
    <h4>{i ? 'Outputs' : 'Inputs'} · {rows.length}</h4>
    {#each rows.slice(0, limit) as output}
      <div>
        {#if output}
          {#if output.scriptpubkey_address}<AddressLink
              {chain}
              address={output.scriptpubkey_address}
            />{:else}Script{/if}
          <span>{amount(String(output.value), chain)}</span>
        {:else}Coinbase{/if}
      </div>
    {/each}
  {/each}
  {#if groups.some((g) => g.length > limit)}<button onclick={() => (limit += 30)}>
      More addresses
    </button>{/if}
{/if}

<style>
  button {
    display: block;
    margin: 14px 0;
    font-size: 13px;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: space-between;
    margin: 9px 0;
    font-size: 12px;
  }
  span {
    overflow-wrap: anywhere;
  }
</style>
