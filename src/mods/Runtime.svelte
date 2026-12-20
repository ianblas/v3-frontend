<script lang="ts">
  import { onMount } from 'svelte'
  import type { Running, Host } from './sdk'
  let { mod, host }: { mod: Running; host: Host } = $props()
  onMount(() => {
    try {
      return mod.hooks.start?.(host, mod.prefs)
    } catch (error) {
      console.error('Could not start', mod.manifest.id, error)
    }
  })
</script>
