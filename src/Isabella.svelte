<script lang="ts">
  import { onMount } from 'svelte'
  let { mirrored, motion }: { mirrored: boolean; motion: boolean } = $props()
  const lines = [
    'Welcome to Monero Street! I’m Isabella.',
    'Are you an angel or is that a ring signature on your head?',
    'We look alike because Monero protects privacy. Each of us is a different transaction.',
    'Block capacity adjusts with demand. A bigger limit means more room on board.',
    'Monero hides the sender, recipient and amount. You can still see the fee.',
  ]
  let index = $state(0)
  let timer: ReturnType<typeof setInterval>
  function advance() {
    index = (index + 1) % (lines.length + 1)
    if (index === lines.length) clearInterval(timer)
  }
  onMount(() => {
    if (motion) timer = setInterval(advance, 30000)
    return () => clearInterval(timer)
  })
</script>

<button class={{ mirrored, guide: true }} onclick={advance} aria-label="Isabella · Next Monero tip">
  <img width="48" height="48" src="/art/xmr/isabella-0.png" alt="Isabella" />
  {#if lines[index]}<span>{lines[index]}</span>{/if}
</button>

<style>
  .guide {
    position: absolute;
    top: var(--guide-y, 80px);
    right: var(--guide-inset, 48%);
    height: var(--guide-size, 44px);
    flex-direction: row-reverse;
    z-index: 2;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    background: none;
    border: 0;
    padding: 0;
    max-width: min(250px, 48%);
    cursor: pointer;
    text-align: left;
  }
  .mirrored {
    right: auto;
    left: var(--guide-inset, 48%);
    flex-direction: row;
  }
  img {
    width: var(--guide-size, 44px);
    flex: none;
    height: auto;
    filter: drop-shadow(0 2px 0 #77482530);
  }
  span {
    overflow-wrap: anywhere;
    font: 600 12px/1.35 system-ui;
    color: #4e3928;
    background: #fff9e9;
    padding: 8px 10px;
    border-radius: 12px 12px 2px 12px;
    box-shadow: 0 2px #87542d30;
  }
  .mirrored span {
    border-radius: 12px 12px 12px 2px;
  }
  .guide:hover span {
    background: white;
  }
</style>
