<script lang="ts">
  import { onMount } from 'svelte'
  import type { Mod } from './types'
  import { confirmGame, exitGame } from './store'
  let { mod }: { mod: Mod } = $props()
  let panel: HTMLDialogElement
  onMount(() => {
    panel.showModal()
    return () => panel.close()
  })
</script>

<dialog
  bind:this={panel}
  aria-labelledby="invite-title"
  aria-describedby="invite-detail invite-scope"
  oncancel={exitGame}
>
  <header>
    <img src="/site/bus.svg" width="68" height="48" alt="" />
    <div><strong>Bundled mod</strong><span>{mod.author} · v{mod.version}</span></div>
  </header>
  <h2 id="invite-title">Start {mod.name}?</h2>
  <p id="invite-detail">
    {mod.id === 'destruction'
      ? 'Tap for a blast or drag the laser to slice through the street. You can rebuild at any time. Live blockchain data stays intact.'
      : mod.description}
  </p>
  <p id="invite-scope">
    This starts the mod for this visit only. Your installed mods and settings stay the same.
  </p>
  <footer>
    <button onclick={exitGame}>Cancel</button>
    <button
      class="start"
      onclick={(event) => {
        if (event.isTrusted) confirmGame(mod)
      }}
    >
      Enable &amp; start
    </button>
  </footer>
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    width: min(420px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px);
    padding: clamp(18px, 5vw, 26px);
    margin: auto;
    background: var(--paper);
    color: var(--ink);
    border: 1px solid var(--edge);
    border-radius: 18px;
    box-shadow: var(--window-shadow);
    text-align: left;
  }
  dialog::backdrop {
    background: rgb(4 13 25 / 67%);
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  header div {
    display: grid;
    gap: 4px;
    font-size: 14px;
  }
  strong {
    color: var(--primary);
  }
  span {
    color: var(--muted);
    font-size: 13px;
  }
  h2 {
    margin: 18px 0 8px;
    font-size: 22px;
    line-height: 1.25;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--muted);
  }
  #invite-scope {
    margin: 16px 0 20px;
    padding: 12px;
    background: var(--subtle);
    border-radius: 10px;
    color: var(--ink);
    font-size: 13px;
  }
  footer {
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
  }
  button {
    min-height: 44px;
    padding: 0 14px;
    border-radius: 9px;
    background: transparent;
    border: 1px solid var(--edge);
    color: var(--ink);
    font-size: 14px;
    font-weight: 650;
    cursor: pointer;
  }
  button:hover {
    background: var(--subtle);
  }
  .start {
    background: var(--primary);
    border-color: transparent;
    color: var(--on-primary);
  }
  .start:hover {
    background: var(--primary-hover);
  }
  button:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }
</style>
