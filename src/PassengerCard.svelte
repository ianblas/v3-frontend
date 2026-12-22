<script lang="ts">
  import { coinColor } from './streetPaint.mjs'
  import { focusColor, isFollowed } from './highlights.mjs'
  import { getContext } from 'svelte'
  import type { StartSpotlight } from './spotlight'
  import { signature } from './passengerV1.mjs'
  import { isabella } from './passengerV3.mjs'
  import RiderSprite from './RiderSprite.svelte'
  import type { Chain } from './features'
  import { short, type Transaction } from './live'
  import { registry, describe } from './contracts'
  import { venues, doorway } from './venues.mjs'
  let {
    id,
    watch,
    chain,
    network,
    tx,
    visible,
  }: {
    watch: string[]
    visible: boolean
    id: string
    network?: import('./mods/types').Network
    chain: Chain
    tx?: Transaction
  } = $props()
  const activity = $derived(
    network
      ? (network.shops?.find((s) => s.id === tx?.activity)?.name ?? network.name + ' transaction')
      : tx?.activity === 'coinbase'
        ? 'Coinbase transaction'
        : tx && venues[chain][doorway(chain, tx)]?.name,
  )
  const name = $derived(
    tx && chain === 'eth'
      ? tx.selector === 'empty' && tx.to
        ? (tx.amount === '0' ? 'Send 0 ETH' : 'Transfer ETH') +
          ' to ' +
          ($registry[tx.to]?.name || short(tx.to))
        : describe(tx, $registry)
      : activity || chain.toUpperCase() + ' transaction',
  )
  const bits = $derived(signature(id))
  function paint(canvas: HTMLCanvasElement) {
    const g = canvas.getContext('2d')!
    if (!bits) return
    for (let i = 0; i < bits.length; i++) {
      g.fillStyle = bits[i] === '1' ? '#8bfbe5' : '#0a2131'
      g.fillRect(i % 16, Math.floor(i / 16), 1, 1)
    }
  }
  let turn = $state(0)
  const start = getContext<StartSpotlight | undefined>('street-spotlight')
  let preview = $state(false)
  let location = $state('')
  function clearPreview() {
    preview = false
  }
  $effect(() => {
    if (!visible) clearPreview()
    else if (start && preview) {
      location = 'Locating…'
      return start(chain, id, (label) => (location = label))
    }
  })
</script>

<svelte:window onblur={clearPreview} />

<div class="passenger" style:--coin={network?.color ?? coinColor[chain]}>
  <button
    class="portrait"
    style:--focus={focusColor(isFollowed(watch, id, tx))}
    title={start ? 'Hover to locate on the street · Click to rotate' : 'Rotate transaction avatar'}
    onpointerenter={(event) => {
      if (event.pointerType !== 'touch') preview = true
    }}
    onpointerleave={clearPreview}
    onpointercancel={clearPreview}
    onfocus={(event) => {
      if (event.currentTarget.matches(':focus-visible')) preview = true
    }}
    onblur={clearPreview}
    aria-label="Rotate transaction avatar"
    onclick={() => (turn = (turn + 1) % 4)}
  >
    <RiderSprite
      id={network?.symbol === 'xmr' ? isabella : id}
      frame={[0, 6, 3, 6][turn]}
      flip={turn === 3}
    />
    <span aria-hidden="true">↻</span>
  </button>
  <div class="facts">
    <strong>{start && preview ? location : 'Transaction Action'}</strong>
    <h4>{name}</h4>
  </div>
  {#if bits}<canvas
      class="signature"
      width="16"
      height="16"
      title="Transaction fingerprint · 256 bits"
      aria-label="Transaction fingerprint"
      {@attach paint}
    ></canvas>{/if}
</div>

<style>
  .passenger {
    display: flex;
    align-items: center;
    gap: 16px;
    margin: -4px 0;
  }
  button.portrait {
    background: color-mix(in srgb, var(--coin) 24%, var(--subtle));
    border: 1px solid var(--rule);
    position: relative;
    flex: none;
    width: 82px;
    aspect-ratio: 1;
    padding: 4px;
    border-radius: 12px;
  }
  .portrait span {
    position: absolute;
    right: 4px;
    top: 0;
    font-size: 14px;
    color: var(--muted);
  }
  .portrait:is(:hover, :focus-visible) {
    outline: 2px solid var(--focus);
    filter: none;
  }
  .facts {
    min-width: 0;
  }
  strong {
    font-weight: 500;
    color: var(--muted);
    font-size: 12px;
  }
  .passenger h4 {
    color: var(--ink);
    font-size: 1.13em;
    font-weight: 600;
    margin: 3px 0 0;
    line-height: 1.35;
    text-transform: none;
    letter-spacing: normal;
  }
  .signature {
    margin-left: auto;
    image-rendering: pixelated;
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 4px;
  }
  @container record (max-width:600px) {
    button.portrait {
      width: 65px;
    }
    .passenger {
      gap: 10px;
    }
    .signature {
      width: 28px;
      height: 28px;
    }
  }
</style>
