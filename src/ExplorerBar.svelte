<script lang="ts">
  import AppearanceToggle from './AppearanceToggle.svelte'
  import { logo } from './appearance'
  import { sharePath } from './sharing.mjs'
  import GlobalSearch from './GlobalSearch.svelte'
  import type { Chain } from './features'
  import type { Block } from './live'
  import type { Pool } from './mempool'
  let {
    street,
    network,
    names,
    favorites,
    blocks = { eth: [], btc: [], ltc: [], bch: [] },
    pools = { eth: null, btc: null, ltc: null, bch: null },
    source,
  }: {
    street: string
    network?: Chain
    names: Record<Chain, string>
    favorites: Record<Chain, string[]>
    blocks?: Record<Chain, Block[]>
    pools?: Record<Chain, Pool | null>
    source?: string
  } = $props()
</script>

<div class="bar">
  <a href={network ? '/explorer#' + network : '/'} class="brand tx-brand">
    <img src={$logo} alt="TxStreet" />
  </a>
  <div class="find">
    <GlobalSearch
      {names}
      chains={['eth', 'btc', 'ltc', 'bch', 'xmr' as Chain]}
      blocks={{ ['xmr' as Chain]: [], ...blocks }}
      pools={{ ['xmr' as Chain]: null, ...pools }}
      {source}
      followed={favorites}
      inspectTx={(c, id) => location.assign(sharePath(c, 'tx', id))}
      inspectAddress={(c, id) => location.assign(sharePath(c, 'address', id))}
      inspectBlock={(c, b) => location.assign(sharePath(c, 'block', b.id))}
      inspectShop={(symbol, id) =>
        location.assign(
          Object.hasOwn(names, symbol)
            ? '/explorer#' + symbol + '/activity/' + encodeURIComponent(id)
            : '/v/' + symbol + '?shop=' + encodeURIComponent(id),
        )}
      inspectProject={(address) => location.assign('/explorer#eth/projects/' + address)}
      browseProjects={() => location.assign('/explorer#eth/projects')}
    />
  </div>
  {#if network}<a class="network" href={'/explorer#' + network} title="Back to block explorer">
      <img src={'/art/' + network + '.png'} alt="" />{names[network]}
    </a>{/if}
  <AppearanceToggle />
  <a class="street" href={street}>
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-hidden="true"
    >
      <path d="M6 2L2 18M14 2l4 16M10 2v4m0 2v4m0 2v4" />
    </svg>
    Open visualizer
  </a>
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    padding: 14px var(--gutter);
    gap: 24px;
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    box-shadow: 0 1px 4px #17395a07;
  }
  .brand img {
    display: block;
    width: 135px;
  }
  .find {
    flex: 1;
    min-width: 0;
  }
  .find :global(.globalSearch) {
    margin-left: auto;
  }
  .network,
  .street {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 550;
  }
  .network {
    text-decoration: none;
    color: var(--ink);
  }
  .network:hover {
    color: var(--link);
  }
  .network img {
    width: 22px;
    height: 22px;
    object-fit: contain;
  }
  .street {
    padding: 10px 14px;
    border-radius: 8px;
    color: var(--on-primary);
    background: var(--primary);
    text-decoration: none;
  }
  .street:hover {
    background: var(--primary-hover);
  }
  @media (max-width: 850px) {
    .bar {
      gap: 12px;
    }
    .network {
      font-size: 0;
      gap: 0;
    }
    .brand img {
      width: 112px;
    }
  }
  @media (max-width: 410px) {
    .network {
      display: none;
    }
  }
  @media (max-width: 369px) {
    .brand img {
      width: 88px;
    }
    .street svg {
      display: none;
    }
    .bar {
      gap: 7px;
    }
  }
  @media (max-width: 660px) {
    .bar {
      flex-wrap: wrap;
      justify-content: space-between;
    }
    .find {
      order: 3;
      flex-basis: 100%;
      min-height: 39px;
    }
    .network {
      margin-left: auto;
    }
    .street {
      padding: 8px 10px;
    }
    .find :global(.box) {
      max-height: calc(100dvh - 142px);
    }
  }
</style>
