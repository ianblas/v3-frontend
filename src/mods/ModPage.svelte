<script lang="ts">
  import AppearanceToggle from '../AppearanceToggle.svelte'
  import { logo } from '../appearance'
  import ModLibrary from './ModLibrary.svelte'
</script>

<div class="bar">
  <div>
    <a href="/" class="tx-brand" aria-label="TxStreet"><img src={$logo} alt="TxStreet" /></a>
    <AppearanceToggle />
    <a class="street" href="/v/eth-btc">Open street ↗</a>
  </div>
</div>
<div class="page"><ModLibrary /></div>

<style>
  .bar {
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
  }
  .bar > div,
  .page {
    max-width: 1032px;
    margin: auto;
    padding: 0 24px;
  }
  .bar > div {
    height: 66px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  a:first-child {
    margin-right: auto;
  }
  img {
    display: block;
    width: 125px;
  }
  .street {
    color: var(--ink);
    font-weight: 600;
    text-decoration: none;
    font-size: 14px;
  }
  .street:hover {
    color: var(--primary);
  }
  .page {
    padding-top: 38px;
    padding-bottom: 72px;
  }
  @media (max-width: 600px) {
    .bar > div,
    .page {
      padding: 0 14px;
    }
    .bar > div {
      height: 58px;
    }
    img {
      width: 104px;
    }
    .page {
      padding-block: 22px 44px;
    }
  }
</style>
