<script lang="ts">
  import { library, activeMods, disable, install, running } from './mods/store'
  import { native } from './mods/native'
  const active = $derived($activeMods.find((m) => m.code?.includes('theme')))
  const custom = $derived($running.find((m) => m.manifest.id === active?.id)?.hooks.theme)
  const installed = $derived($library.installed.filter((x) => x.mod.code?.includes('theme')))
  const themes = ['Auto', 'Default', 'Holiday', 'Matrix'] as const
  let { theme, choice = $bindable() }: { theme: string; choice: (typeof themes)[number] } = $props()
  let menu: HTMLDetailsElement
  function close() {
    menu.open = false
    menu.querySelector('summary')?.focus()
  }
  function outside(event: Event) {
    if (menu.open && !menu.contains(event.target as Node)) menu.open = false
  }
</script>

<svelte:window
  onpointerdown={outside}
  onfocusin={outside}
  onkeydown={(e) => {
    if (menu.open && e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }}
/>
<div class="row">
  Street theme
  <details bind:this={menu}>
    <summary aria-label={'Street theme, ' + (custom?.name ?? theme)}>
      <span class={theme} style:background={custom?.swatch}></span>{custom?.name ??
        (choice === 'Auto' ? 'Auto · ' + theme : theme)}<b>⌄</b>
    </summary>
    <div class="list">
      {#each themes as name}
        <button
          aria-pressed={!custom && choice === name}
          onclick={() => {
            if (active) disable(active.id)
            choice = name
            close()
          }}
        >
          <span class={name === 'Auto' ? theme : name}
          ></span>{name}{#if !custom && choice === name}<b>✓</b>{/if}
        </button>
      {/each}
      {#each installed as item}
        {const skin = $derived(
          native.get(item.mod.id)?.hooks.theme ??
            (item.approval && item.mod.source
              ? { name: item.mod.name, swatch: '#6d899b' }
              : undefined),
        )}
        {#if skin}
          <button
            disabled={$library.paused}
            aria-pressed={active?.id === item.mod.id}
            onclick={() => {
              install(item, active ? [active.id] : [])
              close()
            }}
          >
            <span style:background={skin.swatch}
            ></span>{skin.name}{#if active?.id === item.mod.id}<b>✓</b>{/if}
          </button>
        {/if}
      {/each}
    </div>
  </details>
</div>

<style>
  .row,
  summary,
  button {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .row {
    justify-content: space-between;
    padding: 10px 0;
  }
  details {
    position: relative;
    width: 160px;
  }
  summary,
  button {
    width: 100%;
    background: var(--subtle);
    border-radius: 9px;
    font-size: 13px;
    font-weight: 550;
    padding: 9px;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .list {
    position: absolute;
    top: calc(100% + 4px);
    z-index: 3;
    width: 100%;
    padding: 4px;
    background: var(--paper);
    border: 1px solid var(--edge);
    border-radius: 12px;
    box-shadow: var(--menu-shadow);
  }
  button {
    background: transparent;
  }
  button[aria-pressed='true'] {
    color: var(--link);
  }
  button:hover,
  button[aria-pressed='true'] {
    background: var(--selected);
  }
  b {
    margin-left: auto;
    color: var(--link);
  }
  span {
    height: 22px;
    width: 30px;
    border-radius: 5px;
    border: 1px solid var(--edge);
  }
  .Default {
    background: linear-gradient(110deg, #62b77c 36%, #e3dfd2 36% 64%, #505967 64%);
  }
  .Holiday {
    background: linear-gradient(110deg, #8bc9dc 36%, white 36% 64%, #bd4655 64%);
  }
  .Matrix {
    background: repeating-linear-gradient(90deg, #03130e 0 5px, #29ee88 5px 6px);
  }
</style>
