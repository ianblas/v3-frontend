<script lang="ts">
  let { value, label }: { value: string; label: string } = $props()
  let message = $state('')
  let timer: ReturnType<typeof setTimeout>
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      message = 'Copied'
    } catch {
      message = 'Copy unavailable'
    }
    clearTimeout(timer)
    timer = setTimeout(() => (message = ''), 2200)
  }
</script>

<button class="copyValue" title={'Copy ' + label} aria-label={'Copy ' + label} onclick={copy}>
  {#if message}<span role="status">{message}</span>{:else}
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.35"
      width="15"
      height="15"
      aria-hidden="true"
    >
      <rect x="5.5" y="5.5" width="9" height="9" rx="2" /><path
        d="M10.5 4V3.5a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2H4"
      />
    </svg>
  {/if}
</button>
