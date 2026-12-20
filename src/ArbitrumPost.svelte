<script lang="ts">
  import { untrack } from 'svelte'
  import RiderSprite from './RiderSprite.svelte'
  import { stops, type Reading } from './rollup'
  import type { Block } from './live'
  import { hoverColor } from './highlights.mjs'
  import { blockAge } from './recentBlocks.mjs'
  let {
    readings,
    recent,
    inspect,
    project,
    mirrored,
    motion,
    now,
  }: {
    readings: Reading[]
    recent: Block[]
    inspect: (block: Block | null, id?: string) => void
    project: (name: string, address: string) => void
    mirrored: boolean
    motion: boolean
    now: number
  } = $props()
  // Each storefront represents direct calls to one Arbitrum One deployment.
  const shops = [
    ['GMX', '0x900173a66dbd345006c51fa35fa3ab760fcd843b', '#276a91'],
    ['Uniswap', '0x5e325eda8064b456f4781070c0738d849c824258', '#cc3869'],
    ['USDC', '0xaf88d065e77c8cc2239327c5edb3a432268e5831', '#2273bb'],
    ['Aave', '0x794a61358d6845594f94dc1db02a252b5b4814ad', '#7851aa'],
    ['Camelot', '0xc873fecbd354f5a56e00e710b90ef4201db2448d', '#c67b22'],
    ['WETH', '0x82af49447d8a07e3bd95bd0d56f35241523fbab1', '#5352a6'],
  ]
  const head = $derived(readings[0])
  const calls = $derived(recent.flatMap((block) => block.rows.map((row) => ({ row, block }))))
  // Keep each observed rider tied to its original inspector as newer heads arrive.
  let riders = $state.raw<typeof calls>([])
  let frozen = $state(false)
  let cursor = 0
  $effect(() => {
    const current = head.block
    if (!current || frozen) return
    const next = untrack(() => riders).filter((r) => recent.includes(r.block))
    const seen = new Set(next.map((r) => r.row.id))
    for (const item of calls) {
      if (
        seen.has(item.row.id) ||
        item.row.from?.toLowerCase() === '0x00000000000000000000000000000000000a4b05'
      )
        continue
      if (next.length === 10 && item.block !== current) break
      const slot = next.length < 10 ? next.length : cursor
      next[slot] = item
      seen.add(item.row.id)
      cursor = (slot + 1) % 10
      if (!cursor) break
    }
    riders = next
  })
</script>

<div class={{ post: true, mirrored, still: !motion || head.error }} style:--mint={hoverColor}>
  <div class="belt" aria-hidden="true">
    {#each [8, 29, 50, 71, 92] as y}<i style:top={y + '%'}></i>{/each}
  </div>
  <div class="plaza">
    <div class="board">
      {#each stops as stop, i}
        {const b = $derived(readings[i].block)}
        {const stale = $derived(readings[i].error)}
        <button
          class="sign"
          disabled={!b}
          onclick={() => inspect(b)}
          title={stop.info + (b ? ' • ' + blockAge(b.timestamp, now) : '')}
          style:--light={stale ? '#ff765b' : ['#50edbc', '#ffc559', '#e7eeff'][i]}
        >
          <i></i>{['Sequenced', 'Safe', 'Finalized'][i]}
          <strong>
            {stale ? 'Stale · ' : ''}{b
              ? '#' + b.height.toLocaleString('en-US')
              : stale
                ? 'Retrying'
                : '…'}
          </strong>
        </button>
      {/each}
    </div>
    <button
      class="desk"
      onclick={() => inspect(head.block)}
      title="Latest observed Arbitrum block"
      disabled={!head.block}
    >
      <svg viewBox="0 0 400 196" aria-hidden="true">
        <path fill="#33293833" d="M14 148H400L373 195H36Z" />
        <path fill="#95623f" d="M184 8H390V88H184Z" />
        {#each Array(24) as _, i}
          <g
            transform={'translate(' +
              (188 + (i % 8) * 25) +
              ' ' +
              (12 + Math.floor(i / 8) * 25) +
              ')'}
          >
            <path fill="#583a2c" d="M0 0h22v21H0z" /><path fill="#c18854" d="M0 0h22l-3 3H0z" />
            {#if i % 5 !== 1}<path fill="#fff2cc" d="M3 9H19V20H3Z" /><path
                fill="#d2ad83"
                d="M3 9l8 7 8-7-8 4z"
              />{/if}
          </g>
        {/each}
        <path fill="#3a589a" d="M5 136H396L380 187H25Z" />
        <path fill="#203769" d="M5 136L25 187H47L32 136ZM396 136L380 187H362L367 136Z" />
        <path fill="#7795dd" d="M5 136L27 96H375L396 136Z" />
        <path fill="#26417d" d="M33 101H99L93 129H23Z" />
        {#each [0, 1, 2, 3] as i}
          <g transform={'translate(' + (40 - i * 2) + ' ' + (95 + i * 6) + ')'}>
            <path fill="#fff0c8" stroke="#bb986c" d="M0 0h43v13H0z" /><path
              fill="#dab485"
              d="M0 0l22 10L43 0 22 6z"
            />
          </g>
        {/each}
        <path fill="#ffdf9d" d="M105 95h39v31h-39zM282 85h43v38h-43z" />
        <path stroke="#bf4a40" stroke-width="4" d="M125 95v31m-20-18h39M304 85v38m-22-22h43" />
        <path fill="#203769" d="M331 120Q330 81 352 81T377 120Z" />
        <path fill="#fff5db" d="M344 96h19v12h-19zM231 113l34-6 4 16-34 6z" />
        <circle cx="221" cy="76" r="33" fill="#ffdb94" />
        <ellipse cx="210" cy="78" rx="12" ry="14" fill="white" /><ellipse
          cx="232"
          cy="78"
          rx="12"
          ry="14"
          fill="white"
        />
        <circle cx="215" cy="78" r="2.6" /><circle cx="227" cy="78" r="2.6" />
        <path fill="#28437e" d="M186 65Q186 27 221 27T256 65Z" />
        <path fill="#182c55" d="M184 60H258Q221 76 184 60Z" />
        <path fill="white" d="M211 42h20v12h-20z" /><path
          fill="#7188c4"
          d="M211 42l10 9 10-9-10 6Z"
        />
        <path fill="#314e90" d="M193 116Q194 100 203 99L221 108 239 99Q250 103 250 116Z" />
        <circle cx="195" cy="115" r="7" fill="#ffdb94" /><circle
          cx="247"
          cy="115"
          r="7"
          fill="#ffdb94"
        />
        <path fill="#fff" d="M88 143l-11 18 11 6 11-6zM77 164l11 13 11-13-11 6z" />
        <text x="111" y="169" fill="white" font-size="24" font-weight="800">Ethereum POST</text>
      </svg>
    </button>
    <div class="shops">
      {#each shops as [name, address, color], i}
        {const count = $derived(
          calls.filter(({ row }) => row.to?.toLowerCase() === address).length,
        )}
        <button
          class={{ shop: true, striped: i % 3 === 1 }}
          style:--paint={color}
          onclick={() => project(name, address)}
          title={name + ' · ' + count + ' direct calls in recently observed blocks'}
        >
          <span>{name}</span><i></i>{#if count}<b>{count}</b>{/if}
        </button>
      {/each}
    </div>
  </div>
  {#each riders as { row, block }, i (row.id)}
    {const belt = $derived(i % 2 === 0)}
    <button
      class={{ rider: true, lift: belt }}
      onpointerenter={() => (frozen = true)}
      onpointerleave={() => (frozen = false)}
      onfocus={() => (frozen = true)}
      onblur={() => (frozen = false)}
      style:--stride={i < 5 ? '2cqw' : i === 5 ? '0cqw' : '-2cqw'}
      style:left={belt ? '90%' : 8 + Math.floor(i / 2) * 16 + '%'}
      style:top={(belt ? 12 + i * 9.5 : 57 - (i % 4) * 1.6) + '%'}
      title={'Observed in #' + block.height + ' · ' + row.id}
      onclick={() => inspect(block, row.id)}
    >
      <RiderSprite id={row.id} frame={belt || i === 5 ? 3 : 6} flip={i < 5} />
      {#if !belt}<span></span>{/if}
    </button>
  {/each}
</div>

<style>
  .post {
    position: absolute;
    inset: 0;
    container-type: size;
    background-color: #dbd0c8;
    background-image:
      linear-gradient(#61504630 1px, transparent 1px),
      linear-gradient(90deg, #61504630 1px, transparent 1px);
    background-size: 48px 48px;
    color: white;
  }
  .mirrored {
    transform: scaleX(-1);
  }
  .mirrored .plaza {
    transform: scaleX(-1);
  }
  .plaza {
    position: absolute;
    inset: 0 20% 0 0;
  }
  button {
    background: none;
    color: inherit;
    padding: 0;
    border: 0;
    border-radius: 0;
    display: block;
  }
  button:enabled:is(:hover, :focus-visible) {
    outline: 3px solid var(--mint);
    outline-offset: 2px;
  }
  .board {
    position: absolute;
    top: 4%;
    left: 3%;
    width: 43%;
    background: #192738;
    padding: 1cqw;
    border: 4px solid #647181;
    box-shadow:
      0 4px #384252,
      4px 8px #36283325;
    z-index: 1;
  }
  .sign {
    font-size: clamp(10px, 1.95cqw, 16px);
    display: flex;
    gap: 0.8cqw;
    align-items: center;
    width: 100%;
    height: 4.1cqh;
    font-variant-numeric: tabular-nums;
  }
  .sign strong {
    margin-left: auto;
  }
  .sign i {
    background: var(--light);
    width: 1.4cqw;
    aspect-ratio: 1;
    border-radius: 50%;
    box-shadow: 0 0 5px var(--light);
  }
  .desk {
    position: absolute;
    left: 3%;
    top: 4%;
    width: 94%;
    height: 40%;
    filter: drop-shadow(2px 5px #4b382929);
  }
  .desk svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .desk:enabled:is(:hover, :focus-visible),
  .rider:enabled:is(:hover, :focus-visible) {
    outline: none;
    filter: drop-shadow(2px 0 var(--mint)) drop-shadow(-2px 0 var(--mint))
      drop-shadow(0 2px var(--mint)) drop-shadow(0 -2px var(--mint));
  }
  .belt {
    position: absolute;
    inset: 0 3% 2% 83%;
    background: repeating-linear-gradient(#30373a 0 4px, #41484c 4px 6px);
    border-inline: 1cqw solid #f8c253;
    box-shadow:
      0 0 0 0.7cqw #66717a,
      0 0 0 1.4cqw #aaa7a2,
      1cqw 1cqw 0 1.4cqw #0002;
    border-radius: 0 0 1cqw 1cqw;
    animation: scroll 1s linear infinite;
  }
  @keyframes scroll {
    to {
      background-position: 0 -36px;
    }
  }
  .belt i,
  .belt i:before {
    background: none;
    border-radius: 0;
    position: absolute;
    width: 3.5cqw;
    height: 3.5cqw;
    border: solid ivory;
    border-width: 0.65cqw 0.65cqw 0 0;
    left: 50%;
    transform: translateX(-50%) rotate(-45deg);
  }
  .belt i:before {
    content: '';
    left: -1cqw;
    top: 1cqw;
    transform: none;
  }
  .rider {
    position: absolute;
    width: min(10cqw, 10cqh);
    aspect-ratio: 1;
    transform: translate(-50%, -50%);
    filter: drop-shadow(0 4px #312e382e);
    animation: walk 3s ease-in-out both;
  }
  .rider.lift {
    animation: rise 3s linear both;
  }
  .rider:is(:hover, :focus-visible) {
    animation-play-state: paused;
  }
  .rider span {
    position: absolute;
    bottom: 22%;
    right: 0;
    width: 32%;
    height: 22%;
    background: #fff6d6;
    border: 1px solid #b18e68;
    transform: rotate(-15deg);
    clip-path: polygon(0 0, 50% 40%, 100% 0, 100% 100%, 0 100%);
  }
  @keyframes walk {
    from {
      translate: calc(-1 * var(--stride)) 2cqh;
    }
    to {
      translate: var(--stride) -3cqh;
    }
  }
  @keyframes rise {
    from {
      translate: 0 6cqh;
    }
    to {
      translate: 0 -5cqh;
    }
  }
  .still .rider,
  .still .belt {
    animation: none;
  }
  .shops {
    position: absolute;
    inset: 65% 2% 3%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4cqh 8%;
    place-items: center;
  }
  .shop {
    position: relative;
    width: min(100%, 17cqh);
    height: min(100%, 18cqw);
    background: #f4d19d;
    box-shadow:
      inset 0 -1cqw #b58256,
      0 0.75cqw #745644,
      1cqw 1.5cqw #513c3226;
  }
  .shop span {
    display: grid;
    place-items: center;
    background: var(--paint);
    position: absolute;
    inset: 15% -3% 56%;
    font-size: min(2.65cqw, 2.3cqh);
    font-weight: 800;
    box-shadow: 0 0.55cqw #0004;
  }
  .shop:before {
    content: '';
    position: absolute;
    inset: -9% -3% 85%;
    background: var(--paint);
    filter: brightness(1.25);
    clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%);
  }
  .shop.striped:before {
    background: repeating-linear-gradient(90deg, var(--paint) 0 20%, #fff3c2 20% 40%);
  }
  .shop i {
    width: 88%;
    height: 32%;
    border-radius: 0;
    position: absolute;
    inset: 52% 6% 16%;
    background: #74c8e1;
    border: 0.5cqw solid #413839;
  }
  .shop i:after {
    content: '';
    position: absolute;
    inset: -15% 33% -65%;
    background: linear-gradient(#6dc2cd 65%, #31526c 65%);
    border: 0.6cqw solid #323440;
    box-shadow: 0 0 0 0.6cqw #f4d19d;
  }
  .shop b {
    position: absolute;
    top: 40%;
    right: -4%;
    padding: 2px 5px;
    background: #162e3a;
    color: var(--mint);
    font-size: 12px;
    border-radius: 4px;
  }
  :global(.lab[data-theme='Matrix']) .post {
    filter: grayscale(1) sepia(1) hue-rotate(88deg);
    background-color: #193527;
  }
  :global(.lab[data-theme='Holiday']) .post {
    background-color: #dfedf6;
  }
  @container (max-width:470px) {
    .board {
      width: 94%;
      top: 2%;
    }
    .sign {
      height: 3.6cqh;
      font-size: 12px;
    }
    .desk {
      top: 17%;
      height: 29%;
    }
    .shop span {
      font-size: 3cqw;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rider,
    .belt {
      animation: none;
    }
  }
</style>
