<script lang="ts">
  import { quotes } from './quotes'
  import { currentUSD } from './recordValues.mjs'
  import type { Chain } from './features'
  let { chain, raw }: { chain: Chain; raw: string } = $props()
  const price = $derived($quotes[chain])
  const value = $derived(currentUSD(raw, chain, price))
</script>

{#if value && price}
  <span
    class="muted"
    title={'Current CoinGecko quote · $' +
      price.current_price.toLocaleString('en-US') +
      ' per ' +
      chain.toUpperCase() +
      ' · ' +
      new Date(price.last_updated).toLocaleString()}
  >
    {value} now
  </span>
{/if}
