<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host, SlotProps } from './sdk'
  import { running } from './store'
  let {
    area,
    id,
    network,
    record,
  }: {
    area: 'toolbar' | 'record' | 'overlay' | 'app' | 'tool' | 'settings' | 'street'
    id?: string
    network?: SlotProps['network']
    record?: SlotProps['record']
  } = $props()
  const host = getContext<Host | undefined>('txstreet-host')
</script>

{#each $running as mod (mod.manifest.id)}
  {const View = $derived(mod.hooks[area])}
  {#if View && (!id || id === mod.manifest.id)}
    <svelte:boundary>
      <View {host} {record} {network} prefs={mod.prefs} />
      {#snippet failed()}<span role="alert">
          {mod.manifest.name} could not load. Disable it in Mods.
        </span>{/snippet}
    </svelte:boundary>
  {/if}
{/each}
