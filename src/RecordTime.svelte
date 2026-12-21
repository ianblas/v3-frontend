<script lang="ts">
  import { clock } from './clock.mjs'
  let { seconds }: { seconds: number } = $props()
  let format = $state(0)
  const date = $derived(new Date(seconds * 1000))
  const age = $derived.by(() => {
    const diff = Math.floor($clock / 1000) - seconds
    if (diff < 0) return ''
    for (const [span, name] of [
      [86400, 'day'],
      [3600, 'hr'],
      [60, 'min'],
      [1, 'sec'],
    ] as const) {
      const n = Math.floor(diff / span)
      if (n) return n + ' ' + name + (n === 1 ? '' : 's') + ' ago'
    }
    return 'Just now'
  })
</script>

<div class="inline">
  {#if age}<span>{age}</span>{/if}
  <time class="muted" datetime={date.toISOString()}>
    {format === 0
      ? date.toUTCString().slice(5, -4)
      : format === 1
        ? date.toLocaleString()
        : seconds}
  </time>
  <button class="micro" title="Switch time format" onclick={() => (format = (format + 1) % 3)}>
    {['UTC', 'Local', 'Unix'][format]} ↻
  </button>
</div>
