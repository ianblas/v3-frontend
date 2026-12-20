<script lang="ts">
  import { lightMode, setLightMode, appearanceChanged, syncAppearance } from './appearance'
  const label = $derived($lightMode ? 'Switch to dark mode' : 'Switch to light mode')
</script>

<svelte:window
  onstorage={appearanceChanged}
  onpageshow={(e) => {
    if (e.persisted) syncAppearance()
  }}
/>
<button type="button" title={label} aria-label={label} onclick={() => setLightMode(!$lightMode)}>
  <svg
    width="19"
    height="19"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if $lightMode}
      <path d="M20.8 14.4A9.1 9.1 0 0 1 9.6 3.2 9.1 9.1 0 1 0 20.8 14.4Z" />
    {:else}
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    {/if}
  </svg>
</button>

<style>
  button {
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 39px;
    height: 39px;
    border: 1px solid var(--rule);
    border-radius: 8px;
    color: var(--ink);
    background: var(--subtle);
  }
  button:hover {
    background: var(--selected);
    color: var(--link);
    border-color: var(--edge);
  }
  @media (max-width: 759px) {
    button {
      width: 36px;
      height: 36px;
    }
  }
</style>
