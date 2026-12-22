<script lang="ts">
  import type { Network } from './mods/types'
  import { coinColor } from './streetPaint.mjs'
  import { tick } from 'svelte'
  import type { Block } from './live'
  import { isRollup, type Street } from './features'
  import { rollupsEnabled } from './navigation.mjs'
  let {
    chain,
    block,
    status,
    feeText,
    networks = [],
    nativeCoins = {},
    openNetwork,
    other,
    names,
    label,
    choose,
    only,
    split,
  }: {
    chain: Street
    block: Block | null
    status: string
    feeText?: string
    networks?: Network[]
    nativeCoins?: Record<string, Network>
    openNetwork?: (symbol: string) => void
    other?: Street
    names: Record<Street, string>
    label: string
    choose: (c: Street) => void
    only?: () => void
    split?: (coin: Street) => void
  } = $props()
  const logo = (id: Street) => '/art/' + id + (id === 'base' ? '.svg' : '.png')
  const coins = $derived(
    (Object.keys(names) as Street[]).filter((c) => rollupsEnabled || !isRollup(c)),
  )
  const partners = $derived(split ? coins.filter((coin) => coin !== chain) : [])
  const standardCount = $derived(coins.length + (only ? 1 : partners.length))
  const itemCount = $derived(standardCount + networks.length)
  let expanded = $state(false)
  let root: HTMLDivElement, trigger: HTMLButtonElement
  let items = $state<HTMLButtonElement[]>([])
  function close() {
    expanded = false
    trigger.focus({ preventScroll: true })
  }
  async function show(index: number) {
    expanded = true
    await tick()
    items[index]?.focus()
  }
  function keyboard(event: KeyboardEvent) {
    if (expanded && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    const current = items.indexOf(event.target as HTMLButtonElement)
    const index = current < 0 ? coins.indexOf(chain) : current
    const next =
      event.key === 'ArrowDown'
        ? (index + 1) % itemCount
        : event.key === 'ArrowUp'
          ? (index + itemCount - 1) % itemCount
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? itemCount - 1
              : -1
    if (next >= 0) {
      event.preventDefault()
      void show(next)
    }
  }
  function outside(e: Event) {
    if (expanded && !root.contains(e.target as Node)) expanded = false
  }
</script>

{#snippet icon(id: Street)}
  {#if String(id) === 'xmr'}<img
      style:scale="1.2"
      src="/art/xmr.png"
      alt=""
    />{:else if nativeCoins[id]}<span
      aria-hidden="true"
      class="glyph"
      style:background={nativeCoins[id].color}
    >
      {nativeCoins[id].glyph ?? id[0].toUpperCase()}
    </span>
  {:else}<img style:background={coinColor[id]} src={logo(id)} alt="" />{/if}
{/snippet}
<svelte:window onpointerdown={outside} onfocusin={outside} />
<div class="picker" bind:this={root}>
  <button
    class="trigger"
    bind:this={trigger}
    aria-label={label + ', ' + names[chain]}
    aria-haspopup="menu"
    aria-expanded={expanded}
    onclick={() => (expanded ? close() : show(coins.indexOf(chain)))}
    onkeydown={keyboard}
  >
    {@render icon(chain)}
    <span class="coin">
      <span class="name">{names[chain]}</span>
      <b>{chain.toUpperCase()}</b>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3 6l5 5 5-5"
          stroke="currentColor"
          fill="none"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
    <small
      class={{ coinFee: true, monero: String(chain) === 'xmr' }}
      title={nativeCoins[chain]
        ? 'Median rate in next block'
        : chain === 'eth'
          ? 'Gas price'
          : chain === 'bch'
            ? 'Median pending fee rate'
            : 'Fast fee'}
    >
      {#if isRollup(chain) && block}
        #{block.height.toLocaleString('en-US')}
      {:else}
        {feeText ?? (block ? 'Fee unavailable' : status || 'Connecting…')}
      {/if}
    </small>
  </button>
  {#if expanded}
    <div class="menu explorerMenu" role="menu" aria-label={label}>
      <div class="surfaceHeading">{label}</div>
      <div class="surfaceSheet" role="group" aria-label="Networks">
        {#each coins as coin, i}
          <button
            role="menuitemradio"
            aria-checked={coin === chain}
            data-coin={coin}
            tabindex="-1"
            bind:this={items[i]}
            onclick={() => {
              choose(coin)
              close()
            }}
            onkeydown={keyboard}
          >
            {@render icon(coin)}
            <span>{names[coin]}</span><em class="surfaceBadge">
              {coin === 'arb' || coin === 'base' ? 'L2' : coin.toUpperCase()}
            </em>
            {#if coin === chain}<strong>✓</strong>{:else if coin === other}<strong
                title="Swap sides"
              >
                ⇄
              </strong>{/if}
          </button>
        {/each}
      </div>
      {#if only}
        <button
          role="menuitem"
          tabindex="-1"
          bind:this={items[coins.length]}
          onclick={() => {
            close()
            only?.()
          }}
          onkeydown={keyboard}
        >
          <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
            <rect
              x="2"
              y="3"
              width="22"
              height="16"
              rx="3"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            />
            <rect x="5" y="6" width="16" height="10" rx="1.5" fill="currentColor" opacity=".6" />
          </svg>
          Show only {names[chain]}
        </button>
      {:else if split}
        <div class="sectionTitle">Split view</div>
        {#each partners as coin, i}
          <button
            role="menuitem"
            tabindex="-1"
            bind:this={items[coins.length + i]}
            onclick={() => {
              close()
              split?.(coin)
            }}
            onkeydown={keyboard}
          >
            {@render icon(coin)}
            Split with {names[coin]}
            <strong aria-hidden="true">+</strong>
          </button>
        {/each}
      {/if}
      {#if networks.length}
        <div class="sectionTitle">Mod networks · Block views</div>
        {#each networks as n, i}
          <button
            role="menuitem"
            tabindex="-1"
            bind:this={items[standardCount + i]}
            onkeydown={keyboard}
            onclick={() => {
              close()
              openNetwork?.(n.symbol)
            }}
          >
            <span class="dot" style:background={n.color}></span>{n.name}
            <em class="surfaceBadge">{n.symbol.toUpperCase()}</em>
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
  }
  button {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .trigger {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 1px 9px;
    text-align: left;
    padding: 5px clamp(7px, 2cqw, 20px);
    background: transparent;
    height: 100%;
    border-radius: 0;
  }
  .trigger:hover {
    background: var(--selected);
  }
  .trigger:focus-visible {
    outline-offset: -3px;
  }
  .trigger :is(img, .glyph) {
    grid-row: span 2;
    width: 25px;
    height: 25px;
  }
  .coin {
    display: flex;
    gap: 7px;
    align-items: center;
    align-self: end;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
  }
  .coinFee {
    align-self: start;
    font-weight: 500;
    color: var(--muted);
    max-width: max(86px, 26cqw);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .coinFee.monero {
    width: 88px;
    font-variant-numeric: tabular-nums;
  }
  .trigger[aria-expanded='true'] {
    box-shadow: inset 0 -2px var(--link);
    background: var(--selected);
  }
  .trigger[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }
  .trigger b {
    display: none;
  }
  svg {
    color: var(--muted);
  }
  .glyph {
    display: grid;
    place-items: center;
    color: white;
    font-size: 14px;
    font-weight: 750;
    text-shadow: 0 1px 2px #0005;
  }
  img,
  .glyph {
    width: 25px;
    height: 25px;
    border-radius: 50%;
  }
  :global(.reverse) .menu {
    left: auto;
    right: 6px;
  }
  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
  }
  .menu {
    overflow: auto;
    max-height: 70dvh;
    left: 6px;
    width: min(270px, calc(100cqw - 12px));
  }
  .menu .surfaceSheet {
    padding: 0;
    overflow: hidden;
  }
  .menu button {
    width: 100%;
    font-size: 13px;
    font-weight: 550;
    text-align: left;
    padding: 10px;
    outline-offset: -3px;
    background: transparent;
    border-radius: 0;
    color: var(--ink);
  }
  .menu button + button {
    border-top: 1px solid var(--rule);
  }
  .menu [role='menuitem'] {
    padding: 9px 10px;
    margin-top: 8px;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--paper);
  }
  .menu svg {
    width: 22px;
    color: var(--link);
  }
  .menu button:hover,
  .menu button:focus-visible {
    background: var(--selected);
    color: var(--link);
  }
  .menu [aria-checked='true'] {
    color: var(--link);
  }
  .menu :is(img, .glyph) {
    width: 23px;
    height: 23px;
  }
  em {
    font-size: 11px;
    padding: 2px 5px;
  }
  strong {
    margin-left: auto;
    font-size: 16px;
    color: var(--link);
  }
  @container (max-width: 670px) {
    .trigger {
      gap: 2px 7px;
      padding-inline: 9px;
    }
    .coin {
      font-size: 14px;
    }
    .trigger :is(img, .glyph) {
      width: 25px;
      height: 25px;
    }
  }
  @container (max-width: 535px) {
    .trigger {
      gap: 2px 5px;
      padding-inline: 6px;
    }
    .coin {
      font-size: 14px;
      gap: 4px;
    }
    .trigger :is(img, .glyph) {
      width: 22px;
      height: 22px;
    }
  }
  @container (max-width: 365px) {
    .name {
      display: none;
    }
    .trigger b {
      display: inline;
    }
  }
</style>
