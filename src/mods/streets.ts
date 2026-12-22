import { seating } from '../seating.mjs'
import type { Block, Transaction } from '../live'
import type { Traffic } from '../traffic'
import type { Running, StreetRow, StreetSnapshot } from './sdk'
import type { Network } from './types'

export type StreetFeed = {
  samples?: { at: number; pending?: number; tps?: number }[]
  archive: Block[]
  live?: Traffic
  stats?: StreetSnapshot['stats']
  error?: string
  rate?: string
}

function check(condition: unknown, message: string) {
  if (!condition) throw Error('fetchStreet · ' + message)
}
function validId(value: string) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9._-][a-zA-Z0-9._:-]{0,159}$/.test(value) &&
    value !== 'confirmed' &&
    !/^(bus|house|confirmed):/.test(value)
  )
}
function label(value: string | undefined, limit = 100) {
  check(
    value === undefined || (typeof value === 'string' && value.length <= limit),
    'Invalid text field',
  )
  return value
}

function transactions(input: StreetRow[], network: Network): Transaction[] {
  check(Array.isArray(input) && input.length <= 10000, 'Expected up to 10,000 transactions')
  const ids = new Set()
  const groups = network.shops?.map((s) => s.id) ?? ['network']
  return input.map((r) => {
    check(validId(r?.id) && !ids.has(r.id), 'Invalid or duplicate transaction ID')
    ids.add(r.id)
    check(
      Number.isFinite(r.fee) && r.fee >= 0 && Number.isFinite(r.size) && r.size > 0,
      'Each transaction needs a nonnegative fee rate and positive size',
    )
    check(r.seen === undefined || (Number.isSafeInteger(r.seen) && r.seen > 0), 'Invalid seen time')
    check(!r.activity || groups.includes(r.activity), 'Unknown shop ID')
    return {
      id: r.id,
      fee: r.fee,
      size: r.size,
      vsize: r.size,
      seen: r.seen,
      activity: r.activity || groups[0],
      amount: label(r.amount) ?? '',
      paid: label(r.paid),
      ...(network.symbol === 'xmr'
        ? {
            payment: label((r as StreetRow & { payment?: string }).payment),
            streetScale:
              r.size < 1000
                ? 0.55
                : r.size < 1200
                  ? 0.62
                  : r.size < 1500
                    ? 0.7
                    : r.size < 2500
                      ? 0.85
                      : r.size < 7500
                        ? 0.98
                        : r.size < 50000
                          ? 1.13
                          : 1.32,
          }
        : {}),
    }
  })
}

// Default policy uses fee per capacity unit. A chain with dependency rules can
// provide an ordered projection. No transaction may occupy two seats.
function pack(rows: Transaction[], limit: number, templates?: string[][]) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const buses: Traffic['buses'] = []
  function add(ids: string[], used: number) {
    buses.push({ ids, count: ids.length, load: used / limit })
  }
  if (templates !== undefined) {
    check(Array.isArray(templates) && templates.length <= 25, 'Expected up to 25 projections')
    for (const ids of templates) {
      check(Array.isArray(ids) && ids.length <= rows.length, 'Invalid projection')
      let used = 0
      for (const id of ids) {
        const row = byId.get(id)
        check(row, 'Unknown or repeated projected ID')
        used += row!.size
        byId.delete(id)
      }
      check(used <= limit, 'Projection exceeds capacity')
      add([...ids], used)
    }
  } else {
    for (let i = 0; i < 25 && byId.size; i++) {
      let used = 0
      const ids: string[] = []
      for (const row of byId.values()) {
        if (used + row.size > limit) continue
        ids.push(row.id)
        used += row.size
        byId.delete(row.id)
        if (used === limit) break
      }
      if (!ids.length) break
      add(ids, used)
    }
  }
  if (!buses.length) add([], 0)
  return buses
}

// The same tip commonly spans many pool polls. Retain only the active archive index.
const confirmations = new WeakMap<Block[], Set<string>>()

export function snapshot(
  network: Network,
  data: StreetSnapshot,
  previous: Block[] = [],
  now = Date.now(),
  seat = seating,
): StreetFeed {
  const b = data?.block
  check(
    validId(b?.id) &&
      (b.height === 0 || validId(b.parent)) &&
      Number.isSafeInteger(b.height) &&
      b.height >= 0 &&
      Number.isSafeInteger(b.timestamp) &&
      b.timestamp > 0 &&
      b.timestamp < 1e11 &&
      Number.isFinite(b.limit) &&
      b.limit > 0 &&
      Number.isFinite(b.used) &&
      b.used >= 0,
    'Invalid block ID, parent, height, Unix seconds or capacity',
  )
  if (previous[0]?.id === b.id)
    check(
      previous[0].height === b.height && previous[0].parent === b.parent,
      'Block ID reused for another height or parent',
    )
  const head: Block = {
    id: b.id,
    height: b.height,
    parent: b.parent,
    timestamp: b.timestamp,
    used: b.used,
    limit: b.limit,
    producer: label(b.producer) ?? '',
    rows: transactions(b.rows, network),
  }
  const index = previous.findIndex((p) => p.id === head.parent && p.height === head.height - 1)
  const archive =
    head.id === previous[0]?.id
      ? previous
      : [head, ...(index < 0 ? [] : previous.slice(index, index + 11))]
  const block = archive[0]
  check(
    data.stats === undefined ||
      (!!data.stats && typeof data.stats === 'object' && !Array.isArray(data.stats)),
    'Expected a stats object',
  )
  const stats = Object.entries(data.stats ?? {})
  check(
    stats.length <= 32 &&
      stats.every(
        ([k, v]) =>
          k.trim() &&
          k.length <= 48 &&
          (Number.isFinite(v) || (typeof v === 'string' && v.length <= 80)),
      ),
    'Invalid stat label or value',
  )
  const feed: StreetFeed = { archive, stats: Object.fromEntries(stats) }
  if (data.pending === null) {
    check(data.projections === undefined, 'Projections require pending data')
    return feed
  }
  let confirmed = confirmations.get(archive)
  if (!confirmed) {
    confirmed = new Set<string>()
    for (const b of archive) for (const row of b.rows) confirmed.add(row.id)
    confirmations.set(archive, confirmed)
  }
  const rows = transactions(data.pending, network)
    .filter((r) => !confirmed!.has(r.id))
    .sort((a, b) => b.fee - a.fee)
  const pool = {
    rows,
    ids: rows.map((r) => r.id),
    at: now,
    snapshotAt: now,
    detailed: true,
    stream: false,
    blocks: [],
    headId: block.id,
  }
  const buses = pack(rows, block.limit, data.projections)
  const seats = seat(pool, buses, network.symbol)
  feed.live = { block, pool, inventory: pool, seats, buses, projections: buses }
  const rates = buses[0].ids!.map((id) => seats.rows.get(id)!.fee).sort((a, b) => a - b)
  if (rates.length) {
    const half = rates.length >> 1
    const rate = (rates[half] + rates[(rates.length - 1) >> 1]) / 2
    feed.rate = Number(rate.toPrecision(4)) + ' ' + (network.feeUnit ?? 'fee/unit')
  }
  return feed
}

export function observeStreet(
  mod: Running,
  publish: (state: StreetFeed) => void,
  seat = seating,
  stream?: (signal: AbortSignal) => () => Promise<StreetSnapshot | undefined>,
) {
  const lifetime = new AbortController()
  const receive = stream?.(lifetime.signal)
  const network = mod.manifest.network!
  let archive: Block[] = []
  let samples: NonNullable<StreetFeed['samples']> = []
  let stopped = false
  let timer: ReturnType<typeof setTimeout>
  let controller: AbortController
  async function read() {
    let streamed = false
    controller = new AbortController()
    const signal = controller.signal
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const aborted = new Promise<never>((_, reject) =>
        signal.addEventListener('abort', () => reject(signal.reason), { once: true }),
      )
      const push = receive ? await Promise.race([aborted, receive()]) : undefined
      if (stopped) return
      signal.throwIfAborted()
      const data =
        push ?? (await Promise.race([aborted, mod.hooks.fetchStreet!(network, signal, mod.prefs)]))
      if (stopped) return
      signal.throwIfAborted()
      const feed = snapshot(network, data, archive, Date.now(), seat)
      archive = feed.archive
      streamed = !!push && !!feed.live
      if (feed.live && streamed) feed.live.pool.stream = true
      const elapsed = archive[0].timestamp - archive[archive.length - 1].timestamp
      const seed = network.symbol === 'xmr' ? feed.stats?.['Confirmed TPS'] : undefined
      const tps =
        typeof seed === 'number'
          ? seed
          : elapsed > 0
            ? archive.slice(0, -1).reduce((n, b) => n + b.rows.length, 0) / elapsed
            : undefined
      const at = Date.now()
      samples = [
        ...samples.filter((s) => at - s.at < 900000).slice(-179),
        { at, tps, pending: feed.live?.pool.ids.length },
      ]
      feed.samples = samples
      publish(feed)
    } catch (e) {
      if (!stopped)
        publish({
          archive,
          error:
            e instanceof Error && e.message.startsWith('fetchStreet · ')
              ? e.message
              : 'Feed unavailable · retrying',
        })
    } finally {
      clearTimeout(timeout)
      if (!stopped) timer = setTimeout(read, streamed ? 100 : (network.pollMs ?? 5000))
    }
  }
  void read()
  return () => {
    stopped = true
    clearTimeout(timer)
    lifetime.abort()
    controller.abort()
  }
}
