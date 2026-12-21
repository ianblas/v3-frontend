<script lang="ts">
  import { onMount } from 'svelte'
  import type { Running, Host } from './sdk'
  import { mountHook } from './lifecycle.mjs'
  import { modFailure } from './store'
  let { mod, host }: { mod: Running; host: Host } = $props()
  onMount(() => {
    const mounted = mod
    return mountHook(
      () => mounted.hooks.start?.(host, mounted.prefs),
      (error: unknown) => modFailure(mounted, 'startup', error),
      (error: unknown) => console.error('Mod cleanup', mounted.manifest.id, error),
    )
  })
</script>
