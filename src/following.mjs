// Only a transaction in an observed block is evidence of inclusion.
// Keep the last known block number after its full roster ages out.
export function receiptsFor(ids, blocks, previous) {
  const wanted = new Set(ids)
  /** @type {Record<string,{height:number,hash:string}>} */
  const receipts = {}
  const byHeight = new Map(blocks.map((b) => [b.height, b.id]))
  for (const id of ids) {
    const saved = previous[id]
    if (
      saved &&
      Number.isSafeInteger(saved.height) &&
      typeof saved.hash === 'string' &&
      (!byHeight.has(saved.height) || byHeight.get(saved.height) === saved.hash)
    )
      receipts[id] = saved
  }
  for (const block of blocks) {
    for (const row of block.rows)
      if (wanted.delete(row.id)) receipts[row.id] = { height: block.height, hash: block.id }
    if (!wanted.size) break
  }
  return receipts
}
export function watchItems(ids, pool, buses, blocks, receipts) {
  if (!ids.length) return []
  const wanted = new Set(ids)
  const pending = new Set()
  const slots = new Map()
  if (pool) for (const id of pool.ids) if (wanted.has(id)) pending.add(id)
  for (const [i, bus] of buses.entries())
    for (const id of bus.ids ?? []) if (wanted.has(id)) slots.set(id, i + 1)
  return ids.map((id) => {
    const address = id.length === 42
    const receipt = receipts[id]
    const block = receipt && blocks.find((b) => b.id === receipt.hash)
    const slot = slots.get(id)
    const status = address
      ? 'Address'
      : block
        ? 'Confirmed #' + block.height.toLocaleString('en-US')
        : pending.has(id)
          ? slot && blocks.length
            ? 'Pending #' + (blocks[0].height + slot).toLocaleString('en-US')
            : 'Pending'
          : receipt
            ? 'Seen in #' + receipt.height.toLocaleString('en-US')
            : pool
              ? 'Not in pool'
              : 'Feed unavailable'
    return { id, address, block, pending: pending.has(id), status }
  })
}
