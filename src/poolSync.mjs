import { externalPool } from './mods/feeds.mjs'
import { bitcoinPlan } from './bitcoinPacking.mjs'
import { receivePool } from './protocol.mjs'
import { arrivals } from './networkStats.mjs'

// Bitcoin and Litecoin keep surviving IDs in order, then append additions.
// Send removed positions and the new tail, never clone a six-figure list per delta.
export function reducePacket(previous, packet, chain, source, now) {
  if (source?.relay) packet = externalPool(packet, source)
  const pool = receivePool(previous, packet, chain, source)
  const observations = arrivals(previous, packet, chain, now)
  const plan = chain === 'btc' || chain === 'bch' ? bitcoinPlan(pool) : undefined
  const next = { ...pool, observations, plan }
  if (!packet.base || chain === 'eth') return { next, message: { pool: next } }
  const removed = new Set(packet.removed)
  const cuts = []
  if (removed.size)
    for (let i = 0; i < previous.ids.length; i++) if (removed.has(previous.ids[i])) cuts.push(i)
  const tail = next.ids.slice(previous.ids.length - cuts.length)
  // Send only new row objects across the worker boundary. Positive
  // indices reference the previous list, negative ones the edit list.
  const old = new Map(previous.rows.map((r, i) => [r, i]))
  const rows = []
  const order = Int32Array.from(next.rows, (row) => old.get(row) ?? -rows.push(row))
  return {
    next,
    message: {
      pool: { ...next, ids: tail, rows },
      order,
      base: previous.at,
      cuts,
      total: next.ids.length,
    },
  }
}

/** @param {ReturnType<typeof reducePacket>["message"]} message */
export function unpackPool(previous, message) {
  const { base, cuts, total, order } = message
  if (!base) return message.pool
  if (previous?.at !== base) throw Error('Missing worker base')
  const pool = {
    ...message.pool,
    rows: Array.from(order, (i) => (i < 0 ? message.pool.rows[-i - 1] : previous.rows[i])),
  }
  const old = previous.ids
  if (old.length - cuts.length + pool.ids.length !== total) throw Error('Invalid worker delta')
  if (!cuts.length) return { ...pool, ids: pool.ids.length ? old.concat(pool.ids) : old }
  const ids = new Array(total)
  let read = 0,
    write = 0
  for (const cut of cuts) {
    while (read < cut) ids[write++] = old[read++]
    read++
  }
  while (read < old.length) ids[write++] = old[read++]
  for (const id of pool.ids) ids[write++] = id
  return { ...pool, ids }
}
