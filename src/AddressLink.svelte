<script lang="ts">
  import { explorer, recordLink } from './explorerPreference.mjs'
  import { getContext } from 'svelte'
  import { sharePath } from './sharing.mjs'
  import { addressFor } from './search.mjs'
  import { short } from './live'
  import type { Chain } from './features'
  import ShareButton from './ShareButton.svelte'

  let { chain, address, label }: { chain: Chain; address: string; label?: string } = $props()
  const inspect = getContext<((chain: Chain, address: string) => void) | undefined>(
    'inspect-address',
  )
  const path = $derived(sharePath(chain, 'address', address))
</script>

<span class="accountLink">
  <a
    {...recordLink(
      $explorer(chain, 'address', address),
      inspect && path ? () => inspect(chain, addressFor(chain, address)) : undefined,
    )}
    title={address}
  >
    {label || short(address)}
  </a>
  <ShareButton {chain} id={address} kind="address" compact />
</span>

<style>
  span {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-wrap: wrap;
  }
  a {
    color: var(--link);
    text-decoration: none;
  }
  a:hover {
    text-decoration: underline;
  }
</style>
