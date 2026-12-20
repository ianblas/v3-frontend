<script lang="ts">
  import { onMount } from 'svelte'
  import { boulevardView } from './boulevardData.mjs'
  import { curbX, busCenter, marketEdge } from './streetLayout.mjs'
  import { finishTour } from './site/tour.mjs'

  let { single, customLane, done }: { single: boolean; customLane: boolean; done: () => void } =
    $props()
  const steps = [
    {
      title: 'Meet the transactions',
      text: 'Each person is a transaction. The crowd waits in the mempool. Select someone to see their fee and follow them through the street.',
      target: '.canvas',
      image: 'pass2.png',
    },
    {
      title: 'Watch a block fill up',
      text: 'Buses show which transactions might make it into upcoming blocks. Select a tile for details or the bus frame for the block. Scroll up for confirmed blocks.',
      target: '.canvas',
      image: 'bus.svg',
    },
    {
      title: 'Read the street',
      text: 'Choose a network from the coin menu. Open Data for recent blocks, fees and activity. When pending data is unavailable, the street shows blocks only.',
      target: '.headData',
      image: 'pass7.png',
    },
    {
      title: 'Find a transaction',
      text: 'Search by transaction ID, address or block. Open several results to compare them, or share a link to just one record.',
      target: '.globalSearch',
      image: 'pass5.png',
    },
    {
      title: 'Make it yours',
      text: 'Try a theme or a tool in Mods. You can disable it at any time. To take this tour again, open Settings and choose Display.',
      target: 'button[aria-label="Mods"]',
      image: 'pass8.png',
    },
  ]
  let step = $state(0)
  const current = $derived(steps[step])
  let dialog: HTMLDialogElement, tip: HTMLDivElement, next: HTMLButtonElement
  let focus = $state({ left: 0, top: 0, width: 0, height: 0 })
  let x = $state(0),
    y = $state(0)

  function place() {
    const el = document.querySelector<HTMLElement>('.lab ' + current.target)
    const w = dialog.clientWidth,
      h = dialog.clientHeight
    const rect = el?.getBoundingClientRect() ?? new DOMRect(w / 2, h / 4, 0, 0)
    let { left, top, width, height } = rect
    if (step < 2 && !customLane && width && height) {
      // Use the same logical street coordinates as the renderer, including single-pane centering.
      const view = boulevardView(width, height, single)
      const start = step === 0 ? marketEdge : busCenter - 63
      const end = step === 0 ? curbX : busCenter + 63
      left += width - (view.right - start) * view.scale
      width = (end - start) * view.scale
      top += 44 * view.scale
      height = Math.min(height - 50 * view.scale, (step === 0 ? 338 : 320) * view.scale)
    }
    const l = Math.max(5, left - 5),
      t = Math.max(5, top - 5)
    const r = Math.min(w - 5, left + width + 5),
      b = Math.min(h - 5, top + height + 5)
    focus = { left: l, top: t, width: r - l, height: b - t }
    const tw = tip.offsetWidth,
      th = tip.offsetHeight
    const gap = 22
    const right = r + tw + gap + 12 <= w
    const side = step < 2 && (right || l > tw + gap + 12)
    x = side
      ? right
        ? r + gap
        : l - tw - gap
      : Math.max(12, Math.min(w - tw - 12, (l + r - tw) / 2))
    y = Math.max(12, Math.min(h - th - 14, side ? (t + b - th) / 2 : b + gap))
  }
  $effect(() => {
    if (!dialog || !tip) return
    place()
    const observer = new ResizeObserver(place)
    observer.observe(dialog)
    observer.observe(tip)
    const target = document.querySelector('.lab ' + current.target)
    if (target) observer.observe(target)
    return () => observer.disconnect()
  })
  onMount(() => {
    dialog.showModal()
    place()
    next.focus({ preventScroll: true })
    const modal = dialog
    return () => modal.close()
  })
  function finish() {
    finishTour()
    dialog.close()
    done()
    document
      .querySelector<HTMLButtonElement>('.lab .picker .trigger')
      ?.focus({ preventScroll: true })
  }
  function advance() {
    if (step === steps.length - 1) finish()
    else step++
  }
  function keys(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      if (e.key === 'ArrowRight') advance()
      else step = Math.max(0, step - 1)
    }
  }
</script>

<svelte:window onkeydown={keys} />
<dialog bind:this={dialog} aria-label="Street tour" oncancel={finish}>
  <div
    class="spot"
    aria-hidden="true"
    style:left={focus.left + 'px'}
    style:top={focus.top + 'px'}
    style:width={focus.width + 'px'}
    style:height={focus.height + 'px'}
  ></div>
  <div class="tip" bind:this={tip} style:left={x + 'px'} style:top={y + 'px'}>
    <div class="steps" aria-hidden="true">
      {#each steps as _, i}<span class={{ lit: i <= step }}></span>{/each}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <img src={'/site/' + current.image} width="52" height="52" alt="" />
      <small>Street tour · {step + 1} of {steps.length}</small>
      <h2>{current.title}</h2>
      <p>{current.text}</p>
    </div>
    <div class="actions">
      <button class="skip" onclick={finish}>Skip tour</button>
      {#if step > 0}<button onclick={() => step--}>Back</button>{/if}
      <button class="go" bind:this={next} onclick={advance}>
        {step === steps.length - 1 ? 'Finish' : 'Next →'}
      </button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    color: var(--ink);
    inset: 0;
    position: fixed;
    margin: 0;
    width: 100%;
    height: 100%;
    max-height: none;
    max-width: none;
    padding: 0;
    overflow: hidden;
    background: transparent;
    border: 0;
  }
  dialog::backdrop {
    background: transparent;
  }
  .spot,
  .tip {
    position: absolute;
    border-radius: 15px;
  }
  .spot {
    pointer-events: none;
    border: 2px solid #57ecd0;
    box-shadow:
      0 0 0 150vmax #03091999,
      0 0 14px #46ffe342;
  }
  .tip {
    width: min(374px, 100% - 24px);
    max-height: calc(100% - 26px);
    overflow: auto;
    padding: 21px;
    background: var(--paper);
    border: 1px solid var(--edge);
    box-shadow: var(--window-shadow);
  }
  .steps,
  .actions {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .steps {
    margin-bottom: 17px;
    gap: 5px;
  }
  .steps span {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: var(--edge);
  }
  .steps .lit,
  .go {
    background: var(--primary);
    color: var(--on-primary);
  }
  small {
    font-weight: 650;
    color: var(--primary);
    font-size: 13px;
  }
  img {
    float: right;
    margin-left: 8px;
  }
  h2 {
    font-size: 20px;
    letter-spacing: -0.025em;
    line-height: 1.22;
    margin: 5px 0 10px;
  }
  p {
    font-size: 15px;
    margin: 0 0 18px;
    color: var(--muted);
    line-height: 1.55;
    clear: both;
  }
  button {
    font-size: 14px;
    min-height: 40px;
  }
  .skip {
    margin-right: auto;
    color: var(--muted);
    background: none;
    padding-left: 0;
  }
  .go:hover {
    background: var(--primary-hover);
  }
  button:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 3px;
  }
  @media (max-width: 400px), (max-height: 540px) {
    .tip {
      padding: 15px;
    }
    .steps {
      margin-bottom: 10px;
    }
    img {
      width: 42px;
      height: 42px;
    }
    button {
      padding: 8px 11px;
    }
    p {
      font-size: 14px;
      margin-bottom: 12px;
    }
    h2 {
      font-size: 18px;
    }
  }
</style>
