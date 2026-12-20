<script lang="ts">
  import type { MarkerPosition } from './spotlight'
  import { fitWindow, dragWindow, coversMarker } from './windowBounds.mjs'
  import { getContext, onMount, tick, untrack, type Snippet } from 'svelte'
  let {
    compact = false,
    title,
    original,
    active,
    saved,
    save,
    rename,
    layer,
    side,
    inset = 0,
    minimized,
    minimize,
    raise,
    close,
    children,
  }: {
    compact?: boolean
    title: string
    original: string
    active: boolean
    saved?: { rect: Rect; previous?: Rect }
    save: (geometry: { rect: Rect; previous?: Rect }) => void
    rename: (name: string) => void
    layer: number
    side?: 'left' | 'right'
    minimized: boolean
    minimize: () => void
    inset?: number
    raise: () => void
    close: () => void
    children: Snippet
  } = $props()
  type Rect = { x: number; y: number; w: number; h: number }
  let rect = $state.raw<Rect>({ x: 0, y: 0, w: 0, h: 0 })
  const marker = getContext<MarkerPosition>('street-marker')
  const obscures = $derived(!minimized && coversMarker(rect, marker))
  let previous = $state.raw<Rect>()
  let gesture: { start: Rect; edge: string; id: number; x: number; y: number } | undefined
  let handle = $state<HTMLButtonElement>()
  let input = $state<HTMLInputElement>()
  let editing = $state(false)
  let draft = $state('')
  async function edit() {
    draft = title
    editing = true
    await tick()
    input?.select()
  }
  function finish(commit: boolean, focus: boolean) {
    if (!editing) return
    editing = false
    if (commit) rename(draft === original ? '' : draft)
    if (focus) tick().then(() => handle?.focus({ preventScroll: true }))
  }
  function inputKeys(e: KeyboardEvent) {
    if (e.isComposing || !['Enter', 'Escape'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    finish(e.key === 'Enter', true)
  }
  $effect(() => {
    const geometry = { rect, previous }
    if (rect.w) untrack(() => save(geometry))
  })
  const workspaceHeight = () =>
    document.querySelector('footer')?.getBoundingClientRect().top ?? innerHeight
  const fit = (r: Rect) => fitWindow(r, innerWidth, workspaceHeight())
  function resize() {
    gesture = undefined
    rect = fit(previous ? { x: 6, y: 6, w: innerWidth, h: workspaceHeight() } : rect)
  }
  function maximize() {
    if (previous) {
      rect = fit(previous)
      previous = undefined
    } else {
      previous = rect
      resize()
    }
  }
  onMount(() => {
    const w = compact ? 332 : side ? 420 : 450,
      h = Math.min(compact ? 360 : side ? 640 : 610, innerHeight * 0.83)
    const center =
      innerWidth < 880 || !side ? innerWidth / 2 : innerWidth * (side === 'left' ? 0.25 : 0.75)
    previous = saved?.previous
    rect = fit(
      saved?.rect ?? {
        x: center - w / 2 + (side === 'right' ? -1 : 1) * inset * 32,
        y: (workspaceHeight() - h) / 2 + inset * 32,
        w,
        h,
      },
    )
    if (previous) resize()
    if (active) handle?.focus({ preventScroll: true })
    // A taskbar can appear without the browser viewport changing.
    const workspace = document.querySelector('.lab main')
    if (workspace) {
      const observer = new ResizeObserver(() => {
        if (!gesture && (previous || rect.y + rect.h > workspaceHeight())) resize()
      })
      observer.observe(workspace)
      return () => observer.disconnect()
    }
  })
  function start(e: PointerEvent, edge: string) {
    if (previous || gesture || e.button !== 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    gesture = { start: rect, edge, id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  function change(r: Rect, edge: string, dx: number, dy: number) {
    rect = dragWindow(r, edge, dx, dy, innerWidth, workspaceHeight())
  }
  function move(e: PointerEvent) {
    if (gesture?.id === e.pointerId)
      change(gesture.start, gesture.edge, e.clientX - gesture.x, e.clientY - gesture.y)
  }
  function end(e: PointerEvent) {
    if (gesture?.id === e.pointerId) gesture = undefined
  }
  function keys(e: KeyboardEvent) {
    if (e.key === 'F2') {
      e.preventDefault()
      edit()
      return
    }
    if (previous || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    change(
      rect,
      e.shiftKey ? 'se' : '',
      e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0,
      e.key === 'ArrowUp' ? -16 : e.key === 'ArrowDown' ? 16 : 0,
    )
  }
</script>

<svelte:window onresize={resize} />
<div
  role="dialog"
  tabindex="-1"
  aria-label={title}
  class={{ floating: true, minimized, obscures }}
  style:left={rect.x + 'px'}
  style:top={rect.y + 'px'}
  style:width={rect.w + 'px'}
  style:height={rect.h + 'px'}
  style:z-index={10 + layer}
  onfocusin={raise}
  onpointerdown={raise}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={end}
  onlostpointercapture={end}
>
  <div class="bar">
    {#if editing}
      <input
        aria-label="Window name"
        title="Enter to save · Esc to cancel · Clear for the original name"
        placeholder={original}
        maxlength="80"
        bind:this={input}
        bind:value={draft}
        onkeydown={inputKeys}
        onblur={() => finish(true, false)}
      />
      <button
        aria-label="Save name"
        onpointerdown={(e) => e.preventDefault()}
        onclick={() => finish(true, true)}
      >
        ✓
      </button>
    {:else}
      <button
        class="handle"
        bind:this={handle}
        title={title +
          ' · ' +
          (original !== title ? original + ' · ' : '') +
          'Drag or use arrows to move · Shift + arrows to resize · Double-click to maximize · F2 to rename'}
        onkeydown={keys}
        onpointerdown={(e) => start(e, '')}
        ondblclick={maximize}
      >
        <span aria-hidden="true">⠿</span>
        {title}
      </button>
      <button aria-label="Rename window" title="Rename window (F2)" onclick={edit}>
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          fill="none"
          stroke-linejoin="round"
        >
          <path d="M4 16l13-13 4 4-13 13-5 1zM14 6l4 4" />
        </svg>
      </button>
    {/if}
    <button aria-label="Minimize" onclick={minimize}>−</button>
    <button aria-label={previous ? 'Restore' : 'Maximize'} onclick={maximize}>
      {previous ? '❐' : '□'}
    </button>
    <button aria-label={'Close ' + title} onclick={close}>×</button>
  </div>
  <div class="body">{@render children()}</div>
  {#if !previous}
    {#each ['n', 's', 'e', 'w', 'nw', 'sw', 'ne', 'se'] as edge}
      <div
        aria-hidden="true"
        class="edge {edge}"
        style:cursor={edge + '-resize'}
        onpointerdown={(e) => start(e, edge)}
      ></div>
    {/each}
  {/if}
</div>

<style>
  .floating {
    position: fixed;
    display: flex;
    flex-direction: column;
    color: var(--ink);
    background: var(--page);
    border: 1px solid var(--edge);
    border-radius: 13px;
    box-shadow: var(--window-shadow);
  }
  /* Preserve hit testing so a portrait can stay hovered even when its
     own window is directly over the transaction. */
  .floating.obscures {
    opacity: 0.07;
  }
  @media (prefers-reduced-motion: no-preference) {
    .floating {
      transition: opacity 120ms ease-out;
    }
  }
  .floating.minimized {
    display: none;
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 0 0 12px 12px;
  }
  .bar {
    display: flex;
    align-items: center;
    background: var(--paper);
    border-radius: 12px 12px 0 0;
    padding-right: 6px;
    border-bottom: 1px solid var(--rule);
    user-select: none;
  }
  .bar button:not(.handle) {
    color: var(--muted);
  }
  .bar button {
    background: transparent;
    font-size: 21px;
    padding: 4px;
    width: 36px;
  }
  .bar input {
    min-width: 0;
    flex: 1;
    margin: 4px 0 4px 9px;
    border: 1px solid var(--link);
    background: var(--page);
    color: var(--ink);
    border-radius: 7px;
    padding: 6px 9px;
    font: 600 14px/18px system-ui;
  }
  .bar button:hover {
    background: var(--selected);
  }
  .bar .handle {
    flex: 1;
    width: auto;
    text-align: left;
    cursor: grab;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    touch-action: none;
    font-size: 14px;
    padding: 11px 14px;
  }
  .handle:active {
    cursor: grabbing;
  }
  .handle span {
    color: var(--link);
    margin-right: 7px;
  }
  .edge {
    position: absolute;
    touch-action: none;
    user-select: none;
  }
  .n,
  .s {
    left: 14px;
    right: 14px;
    height: 10px;
  }
  .e,
  .w {
    top: 14px;
    bottom: 14px;
    width: 10px;
  }
  .nw,
  .ne,
  .se,
  .sw {
    width: 21px;
    height: 21px;
  }
  .n,
  .nw,
  .ne {
    top: -5px;
  }
  .s,
  .sw,
  .se {
    bottom: -5px;
  }
  .w,
  .nw,
  .sw {
    left: -5px;
  }
  .e,
  .se,
  .ne {
    right: -5px;
  }
  .se::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 0;
    width: 13px;
    height: 3px;
    border-block: 2px solid var(--muted);
    transform: rotate(-45deg);
  }
</style>
