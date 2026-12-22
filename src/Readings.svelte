<script lang="ts">
  import type { Snippet } from 'svelte'
  let {
    count,
    page = $bindable(0),
    children,
  }: { count: number; page?: number; children: Snippet<[number, number]> } = $props()
  let width = $state(0)
  const capacity = $derived(
    Math.max(1, Math.min(2, Math.floor((width - 26) / (width < 265 ? 86 : 100)))),
  )
  const pages = $derived(Math.ceil(count / capacity))
  const index = $derived(page < 0 ? Math.max(0, pages - 1) : page % Math.max(1, pages))
  const first = $derived(Math.max(0, Math.min(index * capacity, count - capacity)))
</script>

<div class="readings" bind:clientWidth={width}>
  {@render children(first, capacity)}
  {#if pages > 1}<button
      class="more"
      aria-label={'Next pinned stats, page ' + (index + 1) + ' of ' + pages}
      onclick={() => (page = (index + 1) % pages)}
    >
      ›
    </button>{/if}
</div>

<style>
  .readings :global(.reading) {
    position: relative;
    isolation: isolate;
  }
  .readings {
    display: flex;
    justify-content: flex-end;
    align-items: stretch;
    flex: 1;
    min-width: 0;
  }
  :global(.reverse) .readings {
    flex-direction: row-reverse;
  }
  .readings :global(button) {
    border-radius: 0;
    background: transparent;
    font-size: 13px;
    font-weight: 450;
    min-width: 0;
    padding: 4px clamp(6px, 1.6cqw, 18px);
  }
  .readings :global(.reading) {
    display: grid;
    align-content: center;
    gap: 2px;
    text-align: left;
    white-space: nowrap;
    grid-template-columns: minmax(0, 1fr);
  }
  .readings :global(.reading b) {
    font-weight: 600;
  }
  .readings :global(.reading :is(b, small)) {
    text-overflow: ellipsis;
    overflow: hidden;
  }
  .readings :global(button):hover {
    background: var(--selected);
  }
  .readings .more {
    padding: 0;
    width: 26px;
    flex: none;
    font-size: 23px;
    color: var(--link);
  }
  @container (max-width:670px) {
    .readings :global(button) {
      font-size: 13px;
    }
  }
  @container (max-width:535px) {
    .readings :global(.reading) {
      font-size: 12px;
      padding-inline: 5px;
    }
  }
</style>
