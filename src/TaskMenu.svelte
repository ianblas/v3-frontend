<script lang="ts">
  import type { Chain } from './features'
  let {
    more,
    entries,
    activate,
    remove,
  }: {
    more: number
    entries: {
      key: string
      group: string
      name: string
      chain?: Chain
      id?: string
      search: string
    }[]
    activate: (key: string) => void
    remove: (key: string) => void
  } = $props()
  let query = $state(''),
    panel: HTMLDivElement,
    search: HTMLInputElement
  const matches = $derived(
    entries.filter((item) => item.search.toLowerCase().includes(query.trim().toLowerCase())),
  )
  function select(key: string) {
    panel.hidePopover()
    activate(key)
  }
</script>

<button class="more" popovertarget="task-menu" aria-label={'More · ' + more + ' hidden'}>
  More {more} ▴
</button>
<div
  id="task-menu"
  popover="auto"
  tabindex="-1"
  role="dialog"
  aria-label="Windows and following"
  bind:this={panel}
  onbeforetoggle={() => {
    query = ''
  }}
  ontoggle={() => {
    if (panel.matches(':popover-open')) {
      search.focus()
    }
  }}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      panel.hidePopover()
    }
  }}
>
  <div class="menuTop surfaceHeading">
    <strong>Windows & following</strong><button
      aria-label="Close menu"
      onclick={() => panel.hidePopover()}
    >
      ×
    </button>
  </div>
  <input
    bind:this={search}
    bind:value={query}
    type="search"
    placeholder="Search chain, window or transaction ID"
    aria-label="Search taskbar"
    onkeydown={(e) => {
      if (e.key === 'Enter' && matches.length) select(matches[0].key)
    }}
  />
  <div class="results">
    {#each ['Following', 'Minimized', 'Open'] as group}
      {#if matches.some((v) => v.group === group)}
        <div class="surfaceSheet">
          <h4>{group}</h4>
          {#each matches.filter((v) => v.group === group) as item (item.key)}
            <div class="entry edgeRow">
              <button class="choose" title={item.id || item.name} onclick={() => select(item.key)}>
                {#if item.chain}<img
                    src={'/art/' + item.chain + '.png'}
                    alt={item.chain.toUpperCase()}
                  />{/if}
                <span>
                  {item.name}
                </span>
                {#if item.chain}<small>{item.chain.toUpperCase()}</small>{/if}
              </button>
              <button
                aria-label={(group === 'Following' ? 'Unfollow ' : 'Close ') + item.name}
                onclick={() => remove(item.key)}
              >
                {group === 'Following' ? '★' : '×'}
              </button>
            </div>
          {/each}
        </div>
      {/if}
    {/each}
    {#if !matches.length}<p>No matching windows or follows.</p>{/if}
  </div>
</div>

<style>
  .more {
    margin-left: auto;
    flex: none;
    color: var(--link);
    background: var(--subtle);
    white-space: nowrap;
    padding: 8px 10px;
  }
  #task-menu {
    position: fixed;
    inset: auto 10px 54px auto;
    margin: 0;
    width: min(390px, calc(100vw - 20px));
    max-height: calc(100dvh - 72px);
    border-radius: 16px;
    padding: 14px;
    background: var(--page);
    color: var(--ink);
    border: 1px solid var(--edge);
    box-shadow: var(--menu-shadow);
  }
  #task-menu:popover-open {
    display: flex;
    flex-direction: column;
  }
  .menuTop {
    margin-bottom: 0;
    padding-bottom: 7px;
  }
  .results {
    overflow: auto;
    max-height: 52vh;
    min-height: 0;
  }
  .menuTop,
  .entry,
  .choose {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .menuTop {
    justify-content: space-between;
  }
  button {
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
    padding: 8px 10px;
  }
  .entry button,
  .menuTop button {
    background: transparent;
  }
  .entry {
    border-top: 1px solid var(--rule);
  }
  .entry.edgeRow {
    padding-inline: 0;
  }
  .entry:hover,
  .entry:focus-within {
    background: var(--selected);
    border-radius: 9px;
  }
  .choose {
    flex: 1;
    min-width: 0;
    text-align: left;
  }
  .choose span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  img {
    width: 22px;
  }
  small {
    margin-left: auto;
  }
  #task-menu input {
    width: 100%;
    height: auto;
    flex: none;
    margin: 10px 0;
    background: var(--paper);
    border: 1px solid var(--edge);
    padding: 10px;
    font-size: 13px;
    border-radius: 8px;
  }
  h4 {
    color: var(--ink);
    font-size: 13px;
    margin: 6px 0 9px;
  }
</style>
