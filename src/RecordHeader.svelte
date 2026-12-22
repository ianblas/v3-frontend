<script lang="ts">
  import { explorer } from './explorerPreference.mjs'
  import Slot from './mods/Slot.svelte'
  import type { Snippet } from 'svelte'
  import type { Chain } from './features'
  import ShareButton from './ShareButton.svelte'
  import { sharePath } from './sharing.mjs'
  import './records.css'
  let {
    chain,
    kind,
    id,
    heading,
    subtitle,
    actions,
    decoration,
  }: {
    chain: Chain
    kind: 'address' | 'tx' | 'block'
    id: string
    heading: string
    subtitle?: string
    actions?: Snippet
    decoration?: Snippet
  } = $props()
  const linkable = $derived(
    !!sharePath(chain, kind, id) ||
      (String(chain) === 'xmr' && kind !== 'address' && /^[0-9a-f]{64}$/.test(id)),
  )
</script>

<div class="recordHeading">
  <div class="recordTitle">
    {#if decoration}{@render decoration()}{/if}
    <h1>{heading}</h1>
    <span class="chainName">{chain.toUpperCase()}</span>
    {#if subtitle}<span class="subtitle">{subtitle}</span>{/if}
  </div>
  <div class="recordActions">
    <Slot area="record" record={{ chain, kind, id }} />
    {@render actions?.()}
    <ShareButton {chain} {kind} {id} />
    {#if linkable}<a
        class="expandRecord"
        href={$explorer(chain, kind, id)}
        target="_blank"
        rel="noopener noreferrer"
        title="Open full page"
        aria-label="Open full page"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M14 4h6v6m0-6L10 14m0-9H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5" />
        </svg>
      </a>{/if}
  </div>
</div>
