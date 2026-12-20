<script lang="ts">
  import { explorer, recordLink } from './explorerPreference.mjs'
  import type { Chain } from './features'
  import { short } from './live'
  let {
    chain,
    id,
    inspect,
    followed = false,
  }: { chain: Chain; id: string; inspect: (id: string) => void; followed?: boolean } = $props()
</script>

<a {...recordLink($explorer(chain, 'tx', id), () => inspect(id))} title={id}>
  {followed ? '★ ' : ''}{short(id)}
</a>
