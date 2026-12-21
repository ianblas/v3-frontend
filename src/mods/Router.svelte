<script lang="ts">
  import { siteMeta } from '../site/metadata.mjs'
  import { startup } from '../site/boarding'
  import { services, session } from './core'
  import { readShare } from '../sharing.mjs'
  import { onMount } from 'svelte'
  onMount(() => {
    window.addEventListener('txstreetroute', navigate)
    return () => window.removeEventListener('txstreetroute', navigate)
  })
  let href = $state(location.href)
  const url = $derived(new URL(href))
  const item = $derived(readShare(url.pathname))
  const route = $derived($services.get('txstreet.route@1'))
  const Page = $derived(route(url, $services))
  $effect(() => {
    if (Page) void startup?.reveal()
  })
  function navigate() {
    href = location.href
  }
</script>

<svelte:window onpopstate={navigate} onhashchange={navigate} />
{#key $session}
  <svelte:boundary
    onerror={() => {
      void startup?.reveal()
    }}
  >
    {#if Page}
      <Page {url} services={$services} />
    {:else if url.pathname.replace(/\/$/, '') === '/characters'}
      {#await import('../CharacterGallery.svelte') then gallery}<gallery.default />{/await}
    {:else if url.pathname.replace(/\/$/, '') === '/explorer'}
      {#await import('../ExplorerHome.svelte') then explorer}<explorer.default />{/await}
    {:else if siteMeta(url.pathname).missing}
      <main class="missing">
        <a href="/"><img src="/art/logo_darkmode.svg" width="170" alt="TxStreet" /></a>
        <h1>Page not found</h1>
        <p>Check the link or search for a transaction in the explorer.</p>
        <a href="/v/eth-btc">Open visualizer</a> · <a href="/explorer">Search explorer</a>
      </main>
    {:else if item === undefined}
      {#await import('../App.svelte') then main}<main.default />{/await}
    {:else}
      {#await import('../SharedPage.svelte') then record}<record.default {item} />{/await}
    {/if}
    {#snippet failed()}
      <div role="alert">
        Could not open this view. <a href="/mods">Manage mods</a> ·
        <a href="/v/eth-btc?mods=off">Start without mods</a>
      </div>
    {/snippet}
  </svelte:boundary>
{/key}

<style>
  .missing {
    min-height: 100dvh;
    padding: 15vh max(24px, calc(50% - 260px));
    background: #0d1423;
    color: #e5ecf5;
    line-height: 1.6;
  }
  .missing a {
    color: #80eed2;
  }
</style>
