<script lang="ts">
  import { venues } from './venues.mjs'
  import { explorer, recordLink } from './explorerPreference.mjs'
  import { relayBase } from './relayBase.mjs'
  import CurrentUSD from './CurrentUSD.svelte'
  import { confirmationCount } from './recordValues.mjs'
  import RecordHeader from './RecordHeader.svelte'
  import RecordTime from './RecordTime.svelte'
  import CopyValue from './CopyValue.svelte'
  import { fees, decimal, zero } from './receipts.mjs'
  import ShareButton from './ShareButton.svelte'
  import AddressLink from './AddressLink.svelte'
  import PassengerCard from './PassengerCard.svelte'
  import { amount, short, rate, unit, type Transaction } from './live'
  import { registry, labels } from './contracts'
  import type { Chain } from './features'
  import { refreshWhileVisible } from './refresh'
  import Receipt, { type Envelope } from './Receipt.svelte'
  import { sharePath } from './sharing.mjs'
  import { hashFor } from './search.mjs'
  import { fetchBlock, type Block } from './live'
  type Output = {
    script?: string
    category?: string
    tokenAmount?: string
    asset?: { name: string; decimals: number }
    capability?: string
    commitment?: string
    scriptpubkey_type?: string
    scriptpubkey_address?: string
    value: number
  }
  type Input = {
    txid?: string
    vout?: number
    protocol?: string
    unlocking?: string
    sequence?: number
    prevout: Output | null
    is_coinbase?: boolean
  }
  type Detail = Transaction &
    Envelope & {
      cashSpends?: ({ spent: boolean; txid?: string; vin?: number } | null)[]
      inputs?: Input[]
      weight?: number
      bytes?: number
      version?: number
      locktime?: number
      height?: number
      blockHash?: string
      position?: number
      timestamp?: number
      source?: string
      contract?: string
      groups?: (Output | null)[][]
    }
  let {
    chain,
    id,
    visible,
    source,
    saved,
    observation,
    watch,
    toggle,
    head,
    headHash,
    found,
    house,
    block,
    position,
    onBlock,
    related,
    filterBlock,
  }: {
    chain: Chain
    id: string
    visible: boolean
    source?: string
    saved?: Transaction
    observation?: string
    watch: string[]
    toggle: (id: string) => void
    head?: number
    headHash?: string
    found?: (height: number, hash: string) => void
    block?: Block | null
    position?: number
    onBlock?: (b: Block) => void
    related?: (id: string) => void
    filterBlock?: (address?: string) => void
    house?: (venue: string) => void
  } = $props()
  const eth = $derived(chain === 'eth')
  let result = $state.raw<Detail>(),
    busy = $state(false),
    error = $state(false),
    refresh = $state(0),
    tab = $state('Overview'),
    limit = $state(6)
  const tx = $derived<Detail | undefined>(
    (result?.height != null || !block ? result : undefined) ??
      (saved && block
        ? {
            ...saved,
            height: block.height,
            timestamp: block.timestamp,
            blockHash: block.id,
            activity: !eth && position === 1 ? 'coinbase' : saved.activity,
            position,
          }
        : saved),
  )
  let spends = $state.raw<{ spent: boolean; txid?: string; vin?: number }[]>(),
    spendError = $state(false)
  $effect(() => {
    if (!visible || eth || chain === 'bch' || !tx?.groups) return
    const n = tx.groups[1].length
    return refreshWhileVisible(async (signal) => {
      try {
        const res = await fetch(relayBase + '/' + chain + '/outspends/' + id, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        })
        if (!res.ok) throw Error()
        const rows = await res.json()
        if (
          !Array.isArray(rows) ||
          rows.length !== n ||
          rows.some((r) => typeof r.spent !== 'boolean' || (r.spent && !hashFor(chain, r.txid)))
        )
          throw Error()
        if (!signal.aborted) {
          spends = rows
          spendError = false
        }
      } catch {
        if (!signal.aborted) {
          spends = undefined
          spendError = true
        }
      }
    }, 60000)
  })
  let blockStatus = $state('')
  async function visitBlock(hash: string) {
    if (!onBlock) return
    if (block?.id === hash) {
      onBlock(block)
      return
    }
    blockStatus = 'Loading block…'
    try {
      onBlock(await fetchBlock(chain, hash))
      blockStatus = ''
    } catch {
      blockStatus = 'Block unavailable'
    }
  }
  $effect(() => {
    if (!visible) return
    const provider = source
    const attempt = refresh
    return refreshWhileVisible(async (signal) => {
      busy = true
      error = false
      try {
        const res = await fetch(
          relayBase +
            '/' +
            chain +
            '/tx/' +
            id +
            (eth && provider ? '?source=' + encodeURIComponent(provider) : ''),
          {
            signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
            cache: attempt ? 'reload' : 'default',
          },
        )
        if (!res.ok) throw Error()
        const d = await res.json()
        if (signal.aborted) return
        let next: Detail
        if (eth) {
          if (
            (d.logs != null && !Array.isArray(d.logs)) ||
            d.id !== id ||
            !/^\d+$/.test(d.amount) ||
            !Number.isFinite(d.fee)
          )
            throw Error()
          next = d
        } else {
          if (chain === 'bch') {
            if (d.tx?.id !== id || !d.tx.vsize || !Number.isFinite(d.tx.fee)) throw Error()
            next = {
              ...d.tx,
              bytes: d.tx.vsize,
              version: d.version,
              locktime: d.locktime,
              position: d.position,
              inputs: d.vin,
              cashSpends: d.spends,
              groups:
                Array.isArray(d.vin) && Array.isArray(d.vout)
                  ? [d.vin.map((v: Input) => v.prevout ?? null), d.vout]
                  : undefined,
              height: d.height,
              blockHash: d.blockHash,
              timestamp: d.timestamp,
              source: 'Chaingraph',
            }
          } else {
            if (d.txid !== id || !d.weight || !Array.isArray(d.vout) || !Array.isArray(d.vin))
              throw Error()
            const vsize = Math.ceil(d.weight / 4)
            next = {
              id,
              size: Math.min(5, 1 + Math.floor(vsize / 150)),
              inputs: d.vin,
              activity: d.vin[0]?.is_coinbase ? 'coinbase' : saved?.activity,
              weight: d.weight,
              version: d.version,
              locktime: d.locktime,
              bytes: d.size,
              amount: String(d.vout.reduce((sum: bigint, o: Output) => sum + BigInt(o.value), 0n)),
              fee: d.fee / vsize,
              paid: String(d.fee),
              vsize,
              groups: [d.vin.map((v: { prevout: Output | null }) => v.prevout), d.vout],
              source: chain === 'btc' ? 'mempool.space' : 'Litecoin Space',
              height: d.status?.confirmed ? d.status.block_height : undefined,
              blockHash: d.status?.block_hash,
              timestamp: d.status?.block_time,
            }
          }
        }
        result = next
        if (next.height && next.blockHash) found?.(next.height, next.blockHash)
        return next.height ? 120000 : eth ? 12000 : 30000
      } catch {
        if (!signal.aborted) {
          error = true
          return 60000
        }
      } finally {
        if (!signal.aborted) busy = false
      }
    }, 60000)
  })
  const cashShop = $derived(
    chain === 'bch' ? venues.bch.find((v) => v.id === tx?.activity) : undefined,
  )
  const cashAssets = $derived.by(() => {
    const names = new Map<string, string>()
    if (chain === 'bch')
      for (const group of tx?.groups ?? [])
        for (const o of group)
          if (o?.category) names.set(o.category, o.asset?.name || short(o.category))
    return [...names]
  })
  const breakdown = $derived(tx && eth ? fees(tx) : undefined)
  const paid = $derived(breakdown?.total ?? tx?.paid)
  const confirmed = $derived(tx?.height != null)
  const confirmations = $derived(confirmationCount(tx?.height, tx?.blockHash, head, headHash))
  const active = $derived(
    (tab === 'Logs' && tx?.logs) || (tab === 'Inputs & outputs' && tx?.groups) ? tab : 'Overview',
  )
  const typeNames = ['Legacy', 'Access list', 'Dynamic fee', 'Blob', 'Set code']
  function quantity(v: string) {
    return /^0x[0-9a-f]{1,64}$/i.test(v) ? String(BigInt(v)) : '—'
  }
  const fullPrice = $derived(
    tx?.effectiveGasPrice && quantity(tx.effectiveGasPrice) !== '—'
      ? decimal(quantity(tx.effectiveGasPrice), 9)
      : tx?.fee,
  )
</script>

<article class="record lookup" aria-label="Transaction details">
  <RecordHeader {chain} kind="tx" {id} heading="Transaction Details">
    {#snippet actions()}
      <button onclick={() => toggle(id)} aria-pressed={watch.includes(id)}>
        {watch.includes(id) ? '★ Following' : '☆ Follow'}
      </button>
    {/snippet}
  </RecordHeader>
  <div class="recordTabs">
    <button aria-pressed={active === 'Overview'} onclick={() => (tab = 'Overview')}>
      Overview
    </button>
    {#if tx?.logs}<button aria-pressed={active === 'Logs'} onclick={() => (tab = 'Logs')}>
        Logs ({tx.logs.length})
      </button>{/if}
    {#if tx?.groups}<button
        aria-pressed={active === 'Inputs & outputs'}
        onclick={() => (tab = 'Inputs & outputs')}
      >
        Inputs &amp; outputs
      </button>{/if}
  </div>
  {#if error}
    <p class="notice" role="status">
      {tx
        ? 'Lookup unavailable. Showing the last known details.'
        : observation?.startsWith('Pending')
          ? 'The pool contains this transaction ID. Its details are temporarily unavailable.'
          : 'The provider couldn’t return this transaction. It may have been dropped, replaced or missed.'}
      Retrying in a minute.
    </p>
  {/if}
  {#if active === 'Logs' && tx?.logs}
    <div class="sheet">
      <h3>Transaction receipt event logs ({tx.logs.length})</h3>
      {#each tx.logs as log, i}
        <dl class="dataRows">
          <dt>Log {log.logIndex != null ? Number(log.logIndex) : i} · Address</dt>
          <dd>
            <AddressLink {chain} address={log.address} label={log.address} />
            <CopyValue value={log.address} label="emitter address" />
          </dd>
          {#each log.topics as topic, j}<dt>Topic {j}</dt>
            <dd><code>{topic}</code> <CopyValue value={topic} label={'topic ' + j} /></dd>{/each}
          <dt>Data</dt>
          <dd><pre class="raw">{log.data}</pre></dd>
        </dl>
      {:else}<p class="empty">This receipt has no event logs.</p>{/each}
      {#if tx.logs.length}<details>
          <summary>Raw logs</summary>
          <pre class="raw">{JSON.stringify(tx.logs, null, 2)}</pre>
        </details>{/if}
    </div>
  {:else if active === 'Inputs & outputs' && tx?.groups}
    <div class="sheet">
      {#if spendError}<small>Spend status unavailable</small>{/if}
      {#each tx.groups ?? [] as group, i}<h4>{i ? 'Outputs' : 'Inputs'} · {group.length}</h4>
        {#each group.slice(0, limit) as output, j}
          {const parent = $derived(i === 0 ? tx.inputs?.[j] : null)}
          {const spend = $derived(
            i === 1 ? (chain === 'bch' ? tx.cashSpends?.[j] : spends?.[j]) : null,
          )}
          <div class="io">
            <small>#{j} {output?.scriptpubkey_type ?? ''}</small>
            {#if output}{#if output.scriptpubkey_address}<AddressLink
                  {chain}
                  address={output.scriptpubkey_address}
                />{:else}Script{/if}<span>
                {amount(String(output.value), chain)}
              </span>{:else}{parent?.is_coinbase ? 'Coinbase' : 'Previous output unavailable'}{/if}
            {#if parent?.txid && !parent.is_coinbase}<a
                {...recordLink(
                  $explorer(chain, 'tx', parent.txid),
                  related && (() => related(parent.txid!)),
                )}
              >
                ← {short(parent.txid)}:{parent.vout}
              </a>{/if}
            {#if i === 1 && output?.scriptpubkey_type === 'op_return'}<small>
                Unspendable
              </small>{:else if spend?.spent && spend.txid}<a
                {...recordLink(
                  $explorer(chain, 'tx', spend.txid),
                  related && (() => related(spend.txid!)),
                )}
              >
                Spent → {short(spend.txid)}
              </a>{:else if spend}<small>Unspent</small>{/if}
            {#if chain === 'bch'}
              {#if parent?.protocol}<b>
                  {venues.bch.find((v) => v.id === parent.protocol)?.name} contract
                </b>{/if}
              {#if output?.category}
                <div class="cashToken">
                  <b>{output.asset?.name || 'CashToken'}</b>
                  {#if output.tokenAmount && output.tokenAmount !== '0'}
                    · {decimal(output.tokenAmount, output.asset?.decimals)}{/if}
                  {#if output.capability}
                    · NFT · {output.capability === 'none' ? 'immutable' : output.capability}{/if}
                  <div>
                    Category <code>{output.category}</code>
                    <CopyValue value={output.category} label="category" />
                  </div>
                  {#if output.commitment}<div>Commitment <code>{output.commitment}</code></div>{/if}
                </div>
              {/if}
              {#if output?.script || parent?.unlocking}
                <details class="cashToken">
                  <summary>
                    Scripts{parent?.sequence != null ? ' · Sequence ' + parent.sequence : ''}
                  </summary>
                  {#if output?.script}Locking <code>{output.script}</code>{/if}
                  {#if parent?.unlocking}<div>Unlocking <code>{parent.unlocking}</code></div>{/if}
                </details>
              {/if}
            {/if}
          </div>{/each}{/each}
      {#if tx.groups?.some((g) => g.length > limit)}<button onclick={() => (limit += 20)}>
          More inputs &amp; outputs
        </button>{/if}
    </div>
  {:else}
    <div class="sheet">
      <PassengerCard {watch} {visible} {id} {chain} {tx} />
    </div>
    <div class="sheet dataSheet">
      <dl class="dataRows">
        <dt class="wide" title="The unique identifier used to look up this transaction.">
          Transaction Hash
        </dt>
        <dd class="hashLine">
          <code>{id}</code>
          <CopyValue value={id} label="transaction hash" />
        </dd>
        <dt title="The latest result reported by the network provider.">Status</dt>
        <dd class="inline" aria-live="polite">
          <span
            class={{
              pill: true,
              ok: confirmed && tx?.execution !== 'Reverted',
              failed: tx?.execution === 'Reverted',
              warn: !confirmed,
            }}
          >
            {confirmed
              ? tx?.execution === 'Reverted'
                ? '× Reverted'
                : '✓ ' + (tx?.execution || 'Confirmed')
              : result
                ? 'Pending at source'
                : tx
                  ? 'Last observation'
                  : error
                    ? 'Unavailable'
                    : 'Checking network…'}
          </span>
          {#if observation && !confirmed}<span class="muted">{observation}</span>{/if}
        </dd>
        {#if tx?.height != null}
          <dt title="The block containing the transaction.">Block</dt>
          <dd class="inline">
            {#if tx.blockHash && sharePath(chain, 'block', tx.blockHash)}
              <a
                {...recordLink(
                  $explorer(chain, 'block', tx.blockHash, tx.height),
                  onBlock && (() => visitBlock(tx!.blockHash!)),
                )}
              >
                {tx.height}
              </a>
              <ShareButton {chain} kind="block" id={tx.blockHash} compact />
            {:else}{tx.height}{/if}
            {blockStatus}
            {#if chain === 'bch' && tx.position}
              <span class="muted">Position {tx.position}</span>{/if}
            {#if confirmations}<span class="pill">
                {confirmations.toLocaleString()} Block {confirmations === 1
                  ? 'Confirmation'
                  : 'Confirmations'}
              </span>{/if}
          </dd>
        {/if}
        {#if tx?.timestamp}<dt title="Time recorded on the containing block.">Timestamp</dt>
          <dd><RecordTime seconds={tx.timestamp} /></dd>{/if}
        {#if tx?.seen ?? saved?.seen}<dt>First Seen</dt>
          <dd><RecordTime seconds={tx?.seen ?? saved?.seen ?? 0} /></dd>{/if}
      </dl>
      {#if tx}
        {#if eth}
          <dl class="dataRows parties">
            {#each [tx.from, tx.to ?? tx.contract] as address, i}
              <dt title={i ? 'The destination or newly created contract.' : 'The sending account.'}>
                {!i ? 'From' : tx.to ? 'To' : 'Contract Creation'}
              </dt>
              <dd class="inline accountActions">
                {#if address}
                  <AddressLink {chain} {address} label={address} />
                  <CopyValue value={address} label={i ? 'destination address' : 'sender address'} />
                  {#if $labels[address]}<span class="pill">{$labels[address]}</span>{/if}
                  <button class="micro" onclick={() => toggle(address)}>
                    {watch.includes(address) ? '★ Following' : '☆ Follow'}
                  </button>
                  {#if filterBlock}<button class="micro" onclick={() => filterBlock?.(address)}>
                      Filter block
                    </button>{/if}
                  {#if house && $registry[address]}<button
                      class="textLink"
                      onclick={() => house?.(address)}
                    >
                      View project activity →
                    </button>{/if}
                {:else}{i ? 'Contract creation' : 'Unavailable'}{/if}
              </dd>
            {/each}
          </dl>
          <Receipt {tx} />
        {/if}
        <dl class="dataRows">
          <dt
            title={eth
              ? 'Native ETH specified by the sender.'
              : 'Sum of all outputs, including change.'}
          >
            {eth ? 'Value' : 'Output Total'}
          </dt>
          <dd class="inline">
            <img src={'/art/' + chain + '.png'} width="18" height="18" alt="" /><b>
              {tx.rounded ? '≈ ' : ''}{amount(tx.amount, chain)}
            </b>{#if visible}<CurrentUSD
                {chain}
                raw={tx.amount}
              />{/if}{#if tx.execution === 'Reverted'}<span class="muted">
                Requested · reverted
              </span>{/if}
          </dd>
          {#if paid != null}<dt
              title="Fee reported for this transaction, separate from the transfer value."
            >
              {eth && !breakdown?.total && (tx.type === '0x3' || tx.blobs)
                ? 'Execution Fee'
                : 'Transaction Fee'}
            </dt>
            <dd class="inline">
              {amount(paid, chain)}{#if visible}<CurrentUSD {chain} raw={paid} />{/if}
            </dd>{/if}
          <dt
            title={eth
              ? 'Price per unit of gas.'
              : chain === 'bch'
                ? 'Fee per serialized byte.'
                : 'Fee per virtual byte.'}
          >
            {eth ? (confirmed ? 'Gas Price' : 'Reported Gas Price') : 'Fee Rate'}
          </dt>
          <dd>{eth ? fullPrice : rate(tx.fee)} {eth ? 'Gwei' : unit(chain)}</dd>
          {#if cashShop}<dt>Activity</dt>
            <dd>
              {#if house}<button class="textLink" onclick={() => house?.(cashShop!.id)}>
                  {cashShop.name} →
                </button>{:else}{cashShop.name}{/if}
            </dd>{/if}
          {#if cashAssets.length}<dt>CashTokens</dt>
            <dd class="inline">
              {#each cashAssets as [category, assetName]}<button
                  class="textLink"
                  title={category}
                  onclick={() => (tab = 'Inputs & outputs')}
                >
                  {assetName}
                </button>{/each}
            </dd>{/if}
          {#if tx.groups}<dt>Inputs &amp; Outputs</dt>
            <dd>
              <button class="textLink" onclick={() => (tab = 'Inputs & outputs')}>
                {tx.groups[0].length} inputs → {tx.groups[1].length} outputs
              </button>
            </dd>{/if}
        </dl>
        {#if eth}
          <dl class="dataRows">
            {#if tx.gas != null}<dt title="Maximum gas allowed and actual gas consumed.">
                {confirmed ? 'Gas Limit & Usage' : 'Gas Limit'}
              </dt>
              <dd class="inline">
                {tx.gas.toLocaleString()}{#if tx.used != null}
                  <span class="muted">|</span>
                  {tx.used.toLocaleString()}
                  {#if tx.gas > 0}<span class="pill">
                      {((100 * tx.used) / tx.gas).toFixed(2)}%
                    </span>{/if}{/if}
              </dd>{/if}
            {#if !confirmed && observation?.startsWith('Pending') && saved?.estimatedGas}
              <dt>Estimated Gas Used</dt>
              <dd>
                {saved.estimatedGas.toLocaleString()}
                <small class="muted">
                  · {saved.gasBasis}{#if saved.gasSamples}
                    {' (' + saved.gasSamples.toLocaleString() + ' receipts)'}{/if}
                </small>
              </dd>
            {/if}
            {#if tx.baseFeePerGas || tx.cap != null || tx.priority != null}
              <dt>Gas Fees</dt>
              <dd class="inline">
                {#if tx.baseFeePerGas}<span>
                    Base {decimal(quantity(tx.baseFeePerGas), 9)} Gwei
                  </span>{/if}
                {#if tx.cap != null}<span>Max {tx.cap} Gwei</span>{/if}
                {#if tx.priority != null}<span>Max Priority {tx.priority} Gwei</span>{/if}
              </dd>
            {/if}
            {#if breakdown?.burn}<dt>Burnt &amp; Priority Fees</dt>
              <dd class="inline">
                Burnt {amount(breakdown.burn, chain)} <span class="muted">|</span> Priority {amount(
                  breakdown.tip!,
                  chain,
                )}
              </dd>{/if}
            {#if breakdown?.blob}<dt>Blob Fee</dt>
              <dd>
                {amount(breakdown.blob, chain)}{#if tx.paid}
                  · Execution {amount(tx.paid, chain)}{/if}
              </dd>{/if}
          </dl>
        {/if}
        <dl class="dataRows">
          {#if eth}
            <dt>Other Attributes</dt>
            <dd class="inline">
              {#if tx.type}<span class="pill">
                  Type {Number(tx.type)} · {typeNames[Number(tx.type)] ?? 'Other'}
                </span>{/if}
              {#if tx.chainId}<span class="pill">Chain {Number(tx.chainId)}</span>{/if}
              <span class="pill">Nonce {tx.nonce ?? 0}</span>
              {#if !confirmed && observation?.startsWith('Pending') && saved?.accountNonce != null}
                <span class="pill" title="Next nonce required by the confirmed account state">
                  Account nonce {saved.accountNonce}
                </span>
              {/if}
              {#if tx.position}<span class="pill">Position in Block {tx.position - 1}</span>{/if}
            </dd>
            {#if tx.selector && tx.selector !== 'empty'}<dt>Method ID</dt>
              <dd><code>{tx.selector}</code></dd>{/if}
            {#if tx.blobVersionedHashes?.length}<dt>Blob Hashes</dt>
              <dd>
                {#each tx.blobVersionedHashes as hash}<p><code>{hash}</code></p>{/each}
              </dd>{/if}
            {#if tx.authorizationList?.length}<dt>Authorization Targets</dt>
              <dd>
                <small>Requested delegations. Individual authorizations can be skipped.</small>
                {#each tx.authorizationList as a}<p>
                    {#if a.address === zero}Clear delegation{:else}<AddressLink
                        {chain}
                        address={a.address}
                      />{/if} · Nonce {quantity(a.nonce)} · Chain {quantity(a.chainId)}
                  </p>{/each}
              </dd>{/if}
            {#if tx.input}<dt class="wide">Input Data</dt>
              <dd>
                <div class="inline">
                  <span class="muted">{(tx.input.length - 2) / 2} bytes</span><CopyValue
                    label="input data"
                    value={tx.input}
                  />
                </div>
                <pre class="raw">{tx.input}</pre>
              </dd>{/if}
            {#if tx.height && !tx.logs}<dt>Receipt Logs</dt>
              <dd class="muted">Unavailable</dd>{/if}
          {:else}
            {#if tx.inputs?.[0]?.is_coinbase}<dt>Type</dt>
              <dd>Coinbase</dd>
            {:else if chain !== 'bch' && tx.inputs?.length && tx.inputs.every((i) => i.sequence != null)}
              <dt>Signals RBF</dt>
              <dd>{tx.inputs.some((i) => i.sequence! < 0xfffffffe) ? 'Yes' : 'No'}</dd>{/if}
            {#if tx.inputs?.length && tx.inputs.every((i) => i.prevout)}<dt>Input Total</dt>
              <dd>
                {amount(
                  tx.inputs.reduce((s, i) => s + BigInt(i.prevout!.value), 0n).toString(),
                  chain,
                )}
              </dd>{/if}
            {#if tx.version != null}<dt>Version</dt>
              <dd>{tx.version}</dd>{/if}
            {#if tx.locktime != null}<dt>Locktime</dt>
              <dd>{tx.locktime}</dd>{/if}
            {#if tx.bytes}<dt>Size</dt>
              <dd>{tx.bytes} B</dd>{/if}
            {#if tx.weight}<dt>Weight</dt>
              <dd>{tx.weight} WU</dd>{/if}
            {#if tx.vsize && chain !== 'bch'}<dt>Virtual Size</dt>
              <dd>{tx.vsize} vB</dd>{/if}
          {/if}
        </dl>
      {/if}
    </div>
  {/if}
  <div class="recordBottom">
    <span>{tx?.source ?? (saved ? 'Saved snapshot' : 'Transaction lookup')}</span>
    <div class="inline">
      {#if $explorer(chain, 'tx', id) !== location.pathname}<a
          target="_blank"
          rel="noreferrer"
          href={$explorer(chain, 'tx', id)}
        >
          View in explorer ↗
        </a>{/if}
      <button disabled={busy} onclick={() => refresh++}>Refresh ↻</button>
    </div>
  </div>
</article>

<style>
  .cashToken {
    width: 100%;
    font-size: 0.9em;
    overflow-wrap: anywhere;
  }
  .cashToken code {
    white-space: normal;
  }
  .io {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid var(--rule);
    padding: 12px 0;
  }
  h4 {
    margin: 12px 0;
  }
</style>
