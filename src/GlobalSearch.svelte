<script lang="ts">
  import { explorer } from './explorerPreference.mjs'
  import { relayBase } from './relayBase.mjs'
  import { coinColor } from './streetPaint.mjs'
  import { tick } from 'svelte'
  import { running } from './mods/store'
  import { projectInfo, venues } from './venues.mjs'
  import { registry } from './contracts'
  import type { Chain } from './features'
  import { short, type Block } from './live'
  import type { Pool } from './mempool'
  import { shopMatches, localMatches, hashFor, isRequestedBlock } from './search.mjs'
  import ProjectLogo from './ProjectLogo.svelte'
  type Result = {
    chain: Chain
    kind: 'tx' | 'block' | 'address' | 'project'
    id: string
    note: string
    block?: Block
  }
  let {
    chains,
    names,
    blocks,
    pools,
    followed,
    source,
    inspectTx,
    inspectBlock,
    inspectAddress,
    inspectProject,
    inspectShop,
    browseProjects,
  }: {
    chains: Chain[]
    names: Record<Chain, string>
    blocks: Record<Chain, Block[]>
    pools: Record<Chain, Pool | null>
    followed: Record<Chain, string[]>
    source?: string
    inspectTx: (chain: Chain, id: string, block?: Block) => void
    inspectBlock: (chain: Chain, b: Block) => void
    inspectShop: (chain: string, id: string) => void
    browseProjects: () => void
    inspectProject: (address: string) => void
    inspectAddress: (chain: Chain, address: string) => void
  } = $props()
  let panel: HTMLDivElement, input: HTMLInputElement
  let width = $state(0)
  let query = $state(''),
    scope = $state<Chain | 'all'>('all'),
    active = $state(0),
    opened = $state(false)
  let busy = $state(''),
    message = $state(''),
    failed = $state.raw<Result>(),
    resolved = $state.raw<Result[]>([])
  let request: AbortController | undefined
  const text = $derived(query.trim())
  const networks = $derived(scope === 'all' ? chains : [scope])
  const local = $derived.by<Result[]>(() =>
    opened
      ? networks
          .flatMap((c) => localMatches(c, text, blocks[c], pools[c], followed[c], $registry))
          .sort((a, b) => Number(!!b.block) - Number(!!a.block))
      : [],
  )
  const shops = $derived.by(() => {
    if (!opened || !text) return []
    const builtins = networks
      .filter((c) => c !== 'eth' && String(c) !== 'xmr')
      .map((symbol) => ({
        symbol,
        name: names[symbol],
        shops: venues[symbol],
      }))
    const extra =
      scope === 'all'
        ? $running.flatMap((m) =>
            m.manifest.network && m.hooks.fetchStreet ? [m.manifest.network] : [],
          )
        : []
    return shopMatches(text, [...builtins, ...extra])
  })
  type ShopHit = { kind: 'shop'; name: string; id: string; chain: string; note: string }
  // Disambiguate a public hash before sending it to a Monero node.
  const moneroLookups = $derived.by<Result[]>(() => {
    if (String(scope) !== 'xmr' || local.length) return []
    const id = hashFor('xmr', text)
    if (!id) return []
    return (['tx', 'block'] as const).map((kind) => ({
      chain: 'xmr' as Chain,
      kind,
      id,
      note: 'Look up hash',
    }))
  })
  const rows = $derived<(Result | ShopHit)[]>([
    ...moneroLookups,
    ...shops.filter((s) => s.rank === 3),
    ...local,
    ...shops.filter((s) => s.rank !== 3),
    ...resolved.filter(
      (x) => !local.some((y) => x.chain === y.chain && x.id === y.id && x.kind === y.kind),
    ),
  ])
  const targets = $derived(
    networks
      .filter((c) => String(c) !== 'xmr')
      .map((chain) => ({ chain, id: hashFor(chain, text) }))
      .filter((x) => x.id),
  )
  const resolve = $derived(targets.length > 0 && !rows.length)
  function clear() {
    request?.abort()
    busy = ''
    message = ''
    failed = undefined
    active = 0
    resolved = []
  }
  function show() {
    opened = true
  }
  function close() {
    opened = false
    input.blur()
    clear()
    query = ''
    scope = 'all'
  }
  function outside(e: Event) {
    if (opened && !panel.contains(e.target as Node)) close()
  }
  function shortcut(e: KeyboardEvent) {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.repeat ||
      e.altKey ||
      (e.target instanceof Element && e.target.closest('dialog'))
    )
      return
    if (opened && e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    const el = e.target as HTMLElement
    if (
      (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) ||
      (e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !el.isContentEditable &&
        !el.matches?.('input,textarea,select'))
    ) {
      e.preventDefault()
      show()
      input.focus({ preventScroll: true })
      input.select()
    }
  }
  function run() {
    clear()
    request = new AbortController()
    return AbortSignal.any([request.signal, AbortSignal.timeout(30000)])
  }
  async function findHash() {
    if (busy || !resolve) return
    const signal = run()
    const current = request
    busy = 'Checking ' + targets.map((x) => names[x.chain]).join(', ') + '…'
    const found = await Promise.all(
      targets.map(async ({ chain, id }): Promise<Result | undefined> => {
        try {
          const suffix = chain === 'eth' && source ? '?source=' + encodeURIComponent(source) : ''
          const response = await fetch(relayBase + '/search/' + chain + '/' + id + suffix, {
            signal,
          })
          if (!response.ok) return
          const data = await response.json()
          if (
            data.id === id &&
            data.chain === chain &&
            (data.kind === 'tx' || data.kind === 'block')
          )
            return { chain, id, kind: data.kind, note: 'Found by provider' }
        } catch {
          /* Let the other networks finish. */
        }
      }),
    )
    if (current?.signal.aborted) return
    busy = ''
    resolved = found.filter((x): x is Result => !!x)
    if (resolved.length === 1) return choose(resolved[0])
    if (!resolved.length)
      message = 'No provider returned this hash. Check the network and ID or try again later.'
  }
  async function choose(item: Result | ShopHit) {
    if (busy) return
    if (item.kind === 'shop') {
      close()
      inspectShop(item.chain, item.id)
      return
    }
    const { chain, id, kind } = item
    let b = item.block
    if (kind === 'block' && !b && String(chain) === 'xmr') {
      close()
      location.assign($explorer(chain, kind, id))
      return
    }
    if (kind === 'block' && !b) {
      const signal = run()
      const current = request
      busy = 'Loading ' + names[chain] + ' block…'
      try {
        const r = await fetch(relayBase + '/blocks/' + chain + '/' + id, { signal })
        if (!r.ok) throw Error()
        const data = await r.json()
        if (current?.signal.aborted) return
        if (!isRequestedBlock(chain, id, data)) throw Error()
        b = data
      } catch {
        if (current?.signal.aborted) return
        busy = ''
        failed = item
        message =
          names[chain] + ' couldn’t return this block. Check the height or hash and try again.'
        return
      }
    }
    close()
    if (kind === 'block' && b) inspectBlock(chain, b)
    else if (kind === 'project') inspectProject(id)
    else if (kind === 'address') inspectAddress(chain, id)
    else inspectTx(chain, id, b)
  }
  function keys(e: KeyboardEvent) {
    if (e.isComposing) return
    if (!opened && ['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      show()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (resolve) void findHash()
      else if (rows[active]) void choose(rows[active])
    }
    if (rows.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
      tick().then(() =>
        panel.querySelector('#match-' + active)?.scrollIntoView({ block: 'nearest' }),
      )
    }
  }
  function label(item: Result | ShopHit) {
    if (item.kind === 'shop') return item.name
    if (item.kind === 'block' && !item.block && hashFor(item.chain, item.id)) return 'Block'
    if (item.kind === 'block')
      return 'Block #' + (item.block?.height ?? Number(item.id)).toLocaleString('en-US')
    if (item.kind === 'project') return projectInfo(item.id)?.name ?? 'Project'
    if (item.kind === 'address') return $registry[item.id]?.name || 'Address'
    return 'Transaction'
  }
</script>

<svelte:window onkeydowncapture={shortcut} onpointerdown={outside} onfocusin={outside} />
<div
  class={{ globalSearch: true, opened }}
  bind:this={panel}
  role="search"
  aria-label="Search all networks"
>
  <div class="field">
    <label>
      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
      </svg>
      <input
        aria-label="Search transactions, blocks, addresses and projects"
        role="combobox"
        aria-expanded={opened}
        aria-keyshortcuts="Control+k Meta+k /"
        aria-controls={opened ? 'global-matches' : undefined}
        aria-autocomplete="list"
        aria-activedescendant={opened && rows[active] ? 'match-' + active : undefined}
        bind:this={input}
        bind:value={query}
        bind:clientWidth={width}
        onfocus={show}
        onclick={show}
        oninput={() => {
          show()
          clear()
        }}
        onkeydown={keys}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        maxlength="128"
        placeholder={width < 145
          ? 'Search'
          : width < 340
            ? 'Search all networks'
            : 'Search transactions, blocks, addresses or projects'}
      />
    </label>
    {#if opened}
      <button class="close" aria-label="Close search" onclick={close}> × </button>
    {:else}
      <kbd aria-hidden="true">/</kbd>
    {/if}
  </div>
  {#if opened}
    <div class="box">
      <div class="tabs controlTabs">
        <button
          aria-pressed={scope === 'all'}
          onclick={() => {
            clear()
            scope = 'all'
            input.focus()
          }}
        >
          All<span> chains</span>
        </button>
        {#each chains as chain}
          <button
            aria-pressed={scope === chain}
            onclick={() => {
              clear()
              scope = chain
              input.focus()
            }}
          >
            <img
              style:background={coinColor[chain]}
              src={'/art/' + chain + '.png'}
              alt=""
            />{chain.toUpperCase()}
          </button>
        {/each}
      </div>
      <div class="results">
        <p class="caption">
          {!text
            ? 'Latest blocks & following'
            : resolve
              ? 'Exact hash'
              : rows.length
                ? 'Matches'
                : 'Search across networks'}
        </p>
        {#if resolve}
          <button class="result active" disabled={!!busy} onclick={findHash}>
            <b class="arrow">⌕</b>
            <span>
              Find transaction or block<small>
                {targets.map((t) => names[t.chain]).join(' · ')}
              </small>
            </span>
            <strong>Search →</strong>
          </button>
        {/if}
        <div id="global-matches" role="listbox" aria-label="Search results">
          {#each rows as item, i (item.chain + item.kind + item.id)}
            <button
              role="option"
              id={'match-' + i}
              aria-selected={active === i}
              disabled={!!busy}
              class={{ result: true, active: active === i }}
              title={item.kind === 'project' ? label(item) + ' · ' + item.note : item.id}
              onclick={() => choose(item)}
              onfocus={() => (active = i)}
            >
              {#if (item.kind === 'address' || item.kind === 'project') && $registry[item.id]}<ProjectLogo
                  address={item.id}
                  size={30}
                />
              {:else if item.kind === 'shop' && !Object.hasOwn(venues, item.chain)}
                <b class="arrow">⌂</b>
              {:else}<img
                  style:background={coinColor[item.chain as Chain]}
                  src={'/art/' + item.chain + '.png'}
                  alt=""
                />{/if}
              <span>
                {label(item)}<small>
                  {item.note}{item.kind === 'shop' ||
                  item.kind === 'project' ||
                  (item.kind === 'block' && !item.block)
                    ? ''
                    : ' · ' + short(item.id)}
                </small>
              </span>
              <strong>{item.chain.toUpperCase()} →</strong>
            </button>
          {/each}
        </div>
        {#if scope === 'eth' && !text && blocks.eth.length}
          <button
            class="result"
            onclick={() => {
              close()
              browseProjects()
            }}
          >
            Browse projects by category <strong>→</strong>
          </button>
        {/if}
        {#if !rows.length && !resolve && !busy}
          <p>
            {!text
              ? 'Paste a transaction ID, block hash, block height or address.'
              : 'No local matches. Enter a full ID, address or block height to look it up.'}
          </p>
        {/if}
        <div role="status">
          {#if busy || message}<p>{busy || message}</p>{/if}
          {#if failed}<a
              href={$explorer(failed.chain, 'block', failed.id)}
              target="_blank"
              rel="noreferrer"
            >
              View block on explorer ↗
            </a>{/if}
        </div>
      </div>
      <div class="hint">
        <span>↑ ↓ Navigate &nbsp; ↵ Open &nbsp; Esc Close</span>Lookups use public providers
      </div>
    </div>
  {/if}
</div>

<style>
  .globalSearch {
    position: relative;
    width: 100%;
    min-width: 0;
    max-width: 760px;
    container-type: inline-size;
    justify-self: center;
  }
  .globalSearch.opened {
    z-index: 1000;
  }
  .box {
    position: absolute;
    inset: calc(100% + 8px) 0 auto;
    max-height: min(680px, calc(100dvh - 96px));
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--page);
    color: var(--ink);
    border: 1px solid var(--edge);
    box-shadow: var(--menu-shadow);
    border-radius: 14px;
  }
  .field,
  .tabs,
  .tabs button,
  .result,
  .hint {
    display: flex;
    align-items: center;
  }
  .field {
    height: 41px;
    gap: 10px;
    padding: 0 10px 0 14px;
    border: 1px solid var(--edge);
    background: var(--page);
    border-radius: 11px;
    color: var(--muted);
  }
  .field label {
    gap: inherit;
    padding: 0;
    border: 0;
    height: 100%;
    flex: 1;
    min-width: 0;
    cursor: text;
  }
  .field svg,
  .field kbd,
  .field .close {
    flex: none;
  }
  .field kbd {
    border: 1px solid var(--edge);
    color: var(--muted);
    font: 13px/1.4 monospace;
    border-radius: 5px;
    padding: 0 6px;
  }
  .field:hover {
    border-color: var(--link);
  }
  .opened .field {
    color: var(--link);
    border-color: currentColor;
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 12%, transparent);
  }
  input {
    min-width: 0;
    flex: 1;
    background: transparent;
    font-size: 15px;
    border: 0;
    outline: none;
  }
  .field:focus-within {
    border-color: var(--link);
  }
  input::placeholder {
    color: var(--muted);
  }
  .close {
    padding: 0;
    width: 30px;
    height: 30px;
    font-size: 20px;
  }
  .tabs {
    margin: 0;
    gap: 5px;
    flex-wrap: nowrap;
    padding: 14px 12px 4px;
  }
  button {
    font-size: 13px;
  }
  .tabs button {
    justify-content: center;
    gap: 6px;
    flex: 1;
    border-radius: 7px;
    padding: 7px 12px;
    background: var(--paper);
  }
  .tabs button[aria-pressed='true'] {
    background: var(--active);
    color: var(--on-active);
  }
  .tabs img {
    width: 18px;
  }
  img {
    width: 30px;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #465971;
  }
  .results {
    overflow: auto;
    min-height: 0;
    padding: 0 10px 12px;
  }
  .result {
    gap: 12px;
    padding: 10px 12px;
    width: 100%;
    background: var(--paper);
    border: 1px solid var(--rule);
    margin-bottom: 4px;
    text-align: left;
  }
  .result:hover,
  .result.active {
    background: var(--selected);
  }
  .result span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 15px;
  }
  small {
    display: block;
    font-size: 12px;
    color: var(--muted);
    font-weight: 450;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  strong {
    flex: none;
    margin-left: auto;
    color: var(--link);
    font-size: 12px;
  }
  .arrow {
    font-size: 23px;
    text-align: center;
    width: 30px;
    color: var(--link);
  }
  .caption {
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
  }
  p,
  a {
    margin: 12px 10px 8px;
    color: var(--muted);
    font-size: 14px;
  }
  a {
    color: var(--link);
  }
  .hint {
    justify-content: space-between;
    border-top: 1px solid var(--rule);
    color: var(--muted);
    padding: 12px 18px;
    font-size: 12px;
  }
  @container (max-width: 490px) {
    .hint span {
      display: none;
    }
    .tabs {
      gap: 4px;
      padding-inline: 10px;
    }
    .tabs button {
      padding-inline: 6px;
    }
  }
  @media (max-width: 759px) {
    .globalSearch.opened {
      position: absolute;
      width: calc(100% - 16px);
      inset-inline: 8px;
      background: var(--paper);
      box-shadow: 0 0 0 5px var(--paper);
      border-radius: 11px;
    }
    .field kbd {
      display: none;
    }
    .box {
      max-height: calc(100dvh - 76px);
    }
    .field {
      height: 39px;
    }
    input {
      font-size: 16px;
    }
  }
  @media (max-width: 520px) {
    .tabs {
      padding: 10px 9px 0;
      gap: 4px;
    }
    .tabs span,
    .hint span {
      display: none;
    }
    .tabs button {
      padding: 7px 5px;
      font-size: 12px;
      gap: 4px;
    }
    .field {
      gap: 5px;
      padding: 10px;
    }
    .result {
      gap: 8px;
      padding: 10px 8px;
    }
    .hint {
      padding: 9px 15px;
    }
  }
</style>
