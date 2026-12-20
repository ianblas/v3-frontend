<script lang="ts">
  import { relayBase } from './relayBase.mjs'
  type Comparison = {
    at: number
    local: number
    publicAt: number
    public: number
    publicShared: number
    tatumAt?: number
    tatum: number
    tatumShared: number
    conflicts: number
    consumed?: number
    unchecked?: number
    checking?: number
    puddleVerified?: number
    puddleChecking?: number
    coverage?: {
      blocks: number
      total: number
      public: number
      city: number
      extra: number
      cityAt: number
      cityEnabled?: boolean
      puddleEnabled?: boolean
      puddleAt?: number
      puddle?: number
      puddleExtra?: number
    }
  }
  let open = $state(false)
  let result = $state.raw<Comparison>()
  let error = $state(false)
  $effect(() => {
    if (!open) return
    const controller = new AbortController()
    let timer: number
    async function update() {
      try {
        if (document.hidden) return
        const response = await fetch(relayBase + '/pool/eth/compare', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (!response.ok) throw Error()
        const next: Comparison = await response.json()
        if (!controller.signal.aborted) {
          result = next
          error = false
        }
      } catch {
        if (!controller.signal.aborted) error = true
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(update, 15000)
      }
    }
    update()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  })
  const clock = (at: number) => new Date(at).toLocaleTimeString()
</script>

<details bind:open>
  <summary>Compare pending pools</summary>
  {#if error}
    <p>Local stream unavailable. Retrying…</p>
  {:else if result}
    <div class="total"><b>Local pool</b><strong>{result.local.toLocaleString()}</strong></div>
    <p>
      PublicNode{result.coverage && result.coverage.cityEnabled !== false ? ' + TxCity' : ''}{result
        .coverage?.puddleEnabled
        ? ' + Puddle'
        : ''} · snapshots · {clock(result.at)}
    </p>
    {#if result.checking}<p>
        {result.checking.toLocaleString()} live transactions awaiting nonce checks.
      </p>{/if}
    {#if result.coverage?.puddleEnabled && result.puddleVerified != null}
      <p>
        Puddle · {result.puddleVerified.toLocaleString()} in the local pool · {(
          result.puddleChecking ?? 0
        ).toLocaleString()} awaiting checks
      </p>
    {/if}
    <table>
      <thead>
        <tr><th>Snapshot</th><th>Shared</th><th>Local only</th><th>Source only</th></tr>
      </thead>
      <tbody>
        {#each [{ name: 'PublicNode', at: result.publicAt, total: result.public, shared: result.publicShared }, { name: 'Tatum', at: result.tatumAt, total: result.tatum, shared: result.tatumShared }] as row}
          <tr>
            <th>{row.name}<span>{row.at ? clock(row.at) : 'Unavailable'}</span></th>
            {#if row.at}<td>{row.shared.toLocaleString()}</td><td>
                {(result.local - row.shared).toLocaleString()}
              </td><td>{(row.total - row.shared).toLocaleString()}</td>
            {:else}<td colspan="3">—</td>{/if}
          </tr>
        {/each}
      </tbody>
    </table>
    {#if result.consumed || result.unchecked}
      <p>
        Tatum only · {(result.consumed ?? 0).toLocaleString()} consumed nonces · {(
          result.unchecked ?? 0
        ).toLocaleString()} with unverified accounts
      </p>
    {/if}
    {#if result.conflicts}<p>
        {result.conflicts.toLocaleString()} Tatum-only transactions share a sender and nonce with a different
        local transaction.
      </p>{/if}
    {#if result.coverage}
      {const c = $derived(result.coverage)}
      <div class="total">
        <b>Seen before block time</b><strong>
          {c.total
            ? (((c.public + c.extra + (c.puddleExtra ?? 0)) * 100) / c.total).toFixed(1) + '%'
            : '—'}
        </strong>
      </div>
      <p>{c.blocks} linked blocks · {c.total.toLocaleString()} transactions</p>
      <table>
        <tbody>
          <tr><th>PublicNode</th><td>{c.public.toLocaleString()}</td></tr>
          {#if c.cityEnabled !== false}
            <tr>
              <th>TxCity</th><td>
                {c.city.toLocaleString()} · +{c.extra.toLocaleString()} over PublicNode
              </td>
            </tr>
          {/if}
          {#if c.puddleEnabled}
            <tr>
              <th>Puddle</th><td>
                {(c.puddle ?? 0).toLocaleString()} · +{(c.puddleExtra ?? 0).toLocaleString()} unique
              </td>
            </tr>
          {/if}
        </tbody>
      </table>
      <p>
        Raw arrivals before each block timestamp. Each transaction counts once in the combined
        percentage.
      </p>
      {#if c.cityEnabled !== false}<p>TxCity last seen {c.cityAt ? clock(c.cityAt) : '—'}</p>{/if}
      {#if c.puddleEnabled}<p>
          Puddle last seen {c.puddleAt ? clock(c.puddleAt) : '—'} · unique arrivals were missed by the
          other streams.
        </p>{/if}
    {/if}
    <p>
      Snapshot times differ. The comparison uses cached data. Exact records expire on refresh after
      15 minutes without fresh evidence. Early TxCity estimates expire after two minutes.
    </p>
  {:else}<p>Checking snapshots…</p>{/if}
</details>

<style>
  details {
    margin-top: 10px;
    font-size: 13px;
  }
  summary {
    cursor: pointer;
    color: var(--primary);
    font-weight: 650;
  }
  .total {
    display: flex;
    justify-content: space-between;
    margin-top: 12px;
    align-items: center;
  }
  strong {
    font-size: 18px;
    color: var(--primary);
  }
  table {
    width: 100%;
    font-size: 12px;
    border-collapse: collapse;
    margin: 8px 0;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    text-align: right;
    padding: 6px 2px;
    border-bottom: 1px solid var(--rule);
  }
  thead,
  span {
    color: var(--muted);
    font-weight: 500;
  }
  th:first-child {
    text-align: left;
  }
  span {
    display: block;
    font-size: 10px;
  }
  details p {
    font-size: 12px;
    line-height: 1.4;
  }
</style>
