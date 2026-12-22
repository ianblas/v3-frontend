// Snapshots are authoritative. Deltas only apply to a single unchanged tip.
export function applyMonero(previous, packet) {
  if (!Number.isSafeInteger(packet.at) || packet.at <= 0) throw Error('Missing cursor')
  if (!('base' in packet)) {
    if (!packet.block?.id || !(packet.pending === null || Array.isArray(packet.pending)))
      throw Error('Invalid snapshot')
    return packet
  }
  if (!previous?.pending || previous.at !== packet.base || packet.at <= packet.base)
    throw Error('Missed Monero update')
  const byId = new Map(previous.pending.map((row) => [row.id, row]))
  for (const id of packet.removed) if (!byId.delete(id)) throw Error('Unknown removal')
  for (const row of packet.added) {
    if (byId.has(row.id)) throw Error('Repeated addition')
    byId.set(row.id, row)
  }
  return { block: previous.block, pending: [...byId.values()], stats: packet.stats, at: packet.at }
}
