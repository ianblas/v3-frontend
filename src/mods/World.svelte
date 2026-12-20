<script lang="ts">
  import { onMount } from 'svelte'
  import Slot from './Slot.svelte'
  let { id, name, close }: { id: string; name: string; close: () => void } = $props()
  let dialog: HTMLDialogElement
  onMount(() => {
    dialog.showModal()
    return () => dialog?.close()
  })
</script>

<dialog aria-label={name} bind:this={dialog} oncancel={close}>
  <div class="title"><b>{name}</b><button onclick={close}>Back to street ×</button></div>
  <div class="world"><Slot area="app" {id} /></div>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 0;
    max-width: none;
    max-height: none;
    width: 100vw;
    height: 100dvh;
    border: 0;
    padding: 0;
    background: var(--page);
    color: var(--ink);
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  .title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    background: var(--paper);
    padding: 8px 16px;
    border-bottom: 1px solid var(--rule);
  }
  .title button {
    font-size: 13px;
  }
  .world {
    min-height: 0;
    flex: 1;
    position: relative;
    overflow: auto;
  }
</style>
