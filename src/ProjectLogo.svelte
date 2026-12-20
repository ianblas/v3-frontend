<script lang="ts">
  import { projectMark } from './market.mjs'
  import { logoFor } from './projectLogos.mjs'
  import { registry } from './contracts'
  let { address, size = 30 }: { address: string; size?: number } = $props()
  const project = $derived($registry[address])
  const url = $derived(logoFor(project))
  let failed = $state('')
</script>

<span class="mark" style:width={size + 'px'} style:height={size + 'px'} aria-hidden="true">
  {#if url && url !== failed}
    <img
      class={{ local: url.startsWith('/art/') }}
      src={url}
      alt=""
      loading="lazy"
      referrerpolicy="no-referrer"
      onerror={() => (failed = url)}
    />
  {:else}{projectMark(project, address)}{/if}
</span>

<style>
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    background: var(--subtle);
    border: 1px solid var(--edge);
    border-radius: 50%;
    color: var(--link);
    font-size: 16px;
    font-weight: 800;
    overflow: hidden;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #fff;
  }
  img.local {
    background: #275069;
  }
  img[src='/art/tether.png'] {
    background: #16866e;
  }
  img[src='/art/usdc.png'] {
    background: #2775ca;
  }
  img[src='/art/uniswap.png'] {
    background: #b82473;
  }
</style>
