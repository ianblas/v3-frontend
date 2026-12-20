<script lang="ts">
  import { running, configure } from './store'
  let { id }: { id: string } = $props()
  const mod = $derived($running.find((m) => m.manifest.id === id))
</script>

{#if mod?.settings}
  <div class="controls">
    {#each Object.entries(mod.settings) as [k, s]}
      <label>
        {s.label}
        {#if 'choices' in s}
          <select value={mod.prefs[k]} onchange={(e) => configure(id, k, e.currentTarget.value)}>
            {#each s.choices as choice}<option>{choice}</option>{/each}
          </select>
        {:else}
          <input
            type="checkbox"
            checked={!!mod.prefs[k]}
            onchange={(e) => configure(id, k, e.currentTarget.checked)}
          />
        {/if}
      </label>
    {/each}
  </div>
{/if}

<style>
  .controls {
    border-top: 1px solid var(--rule);
    margin-top: 12px;
  }
  .controls label {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font: 500 13px/1.5 system-ui;
    padding: 9px 0 1px;
  }
  .controls select {
    font-size: 13px;
    border: 1px solid var(--edge);
    background: var(--subtle);
    border-radius: 6px;
    padding: 6px;
  }
  .controls input {
    width: 17px;
    height: 17px;
    accent-color: var(--primary);
  }
</style>
