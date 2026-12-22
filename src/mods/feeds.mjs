import { relayBase } from '../relayBase.mjs'
import { endpoint } from './manifest.mjs'
import { readBounded, remoteOptions } from './repository.mjs'

export function additionalSources(mods) {
  return mods.flatMap((m) =>
    m.provider
      ? [
          {
            id: 'mod_' + m.id,
            name: m.name + ' · Mod',
            pollMs: m.provider.pollMs,
            relay: endpoint(m.provider.relay),
            wire: m.provider.source,
          },
        ]
      : [],
  )
}
export function poolRequest(chain, source, cursor) {
  const query = new URLSearchParams({ since: String(cursor || 0) })
  if (chain !== 'eth' && source?.id === 'txcity' && !source.relay)
    return relayBase + '/city/' + chain + '?' + query
  if (source) query.set('source', source.wire ?? source.id)
  return (source?.relay ?? relayBase) + '/pool/' + chain + '?' + query
}
export function externalPool(packet, source) {
  if (!source?.relay) return packet
  if (
    packet.source !== source.wire ||
    !Number.isSafeInteger(packet.total) ||
    packet.total < 0 ||
    packet.total > 50000 ||
    (packet.pending != null && !Array.isArray(packet.pending)) ||
    (packet.queued != null && (!Number.isSafeInteger(packet.queued) || packet.queued < 0)) ||
    (packet.snapshotAt != null && !Number.isSafeInteger(packet.snapshotAt))
  )
    throw Error('Invalid mod pool')
  const address = (s) => typeof s === 'string' && /^0x[0-9a-f]{40}$/i.test(s)
  const pending = packet.pending?.map((row) => {
    if (
      typeof row.id !== 'string' ||
      !address(row.from) ||
      (row.to != null && row.to !== '' && !address(row.to)) ||
      typeof row.amount !== 'string' ||
      row.amount.length > 90 ||
      row.size < 1 ||
      row.size > 5 ||
      [row.cap, row.priority].some((n) => n != null && (!Number.isFinite(n) || n < 0)) ||
      (row.selector != null && (typeof row.selector !== 'string' || row.selector.length > 64)) ||
      row.blockHash != null ||
      row.height != null ||
      row.blockNumber != null
    )
      throw Error('Invalid mod transaction')
    const {
      id,
      from,
      to,
      nonce,
      accountNonce,
      gas,
      amount,
      fee,
      cap,
      priority,
      size,
      selector,
      rounded,
    } = row
    return {
      id,
      from,
      to,
      nonce,
      accountNonce,
      gas,
      amount,
      fee,
      cap,
      priority,
      size,
      selector,
      rounded: rounded === true,
    }
  })
  const {
    base,
    at,
    stream,
    total,
    snapshotAt,
    queued,
    checking,
    streamOnly,
    coverageLimit,
    removed,
  } = packet
  return {
    source: source.id,
    base,
    at,
    stream: stream === true,
    total,
    snapshotAt,
    queued,
    checking,
    streamOnly: streamOnly === true,
    coverageLimit,
    removed,
    pending,
  }
}
const validID = (id) => typeof id === 'string' && /^[a-z0-9._:-]{1,160}$/i.test(id)
export function networkBlock(raw) {
  if (
    !validID(raw.id) ||
    !Number.isSafeInteger(raw.height) ||
    raw.height < 0 ||
    !Array.isArray(raw.rows) ||
    raw.rows.length > 10000
  )
    throw Error('Invalid block')
  const seen = new Set()
  const rows = raw.rows.map((row) => {
    const weight = row.used ?? row.vsize ?? row.size ?? 1
    if (
      !validID(row.id) ||
      seen.has(row.id) ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > 1e12 ||
      (row.fee != null && (!Number.isFinite(row.fee) || row.fee < 0))
    )
      throw Error('Invalid transaction')
    seen.add(row.id)
    return { id: row.id, vsize: weight, fee: row.fee }
  })
  return { id: raw.id, height: raw.height, rows }
}
/** @param {import('./sdk').Running} [adapter] */
export async function head(network, signal, adapter) {
  if (adapter?.hooks.fetchHead)
    return networkBlock(
      await adapter.hooks.fetchHead(
        network,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        adapter.prefs,
      ),
    )
  const res = await fetch(endpoint(network.relay) + '/blocks/' + network.symbol, {
    ...remoteOptions,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  return networkBlock(JSON.parse(await readBounded(res, 4 * 1024 * 1024)))
}
