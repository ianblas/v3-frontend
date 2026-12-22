import { marketEdge, marketLotEnd } from './streetLayout.mjs'
import { logoFor } from './projectLogos.mjs'
import { addresses, venues, doorway, projectAddress, uniqueCalls, revision } from './venues.mjs'
import { identity } from './crowd.mjs'

export const capacity = 18
export const facadeScale = 1.24
export const pitch = 90 * facadeScale + 29
export const top = 69
// Leave the central sidewalk open. Add a third column only when the
// street has room for full-width signs. Coordinates mirror with the pane.
export function marketLayout(left = -112, chain = 'eth') {
  const columns = left <= -222 ? 3 : 2
  const edge = left
  const step = Math.min(128, (marketLotEnd - edge) / columns)
  // The sign spans 99 of 112 texture units. Pack by its physical width,
  // keeping the full texture scale for the artwork, doors and logo overlays.
  const frontage = (step * 99) / 112
  // Let the outer wall run past the crop on either street. Leave enough
  // inset for the 21px logo, even on the narrowest three-column layout.
  const first = edge + (51 * step) / 112
  const rowY = (i) => top + Math.floor(i / columns) * pitch + 90 * facadeScale
  // Anchor variation to the lot so changes in occupants never move a door.
  // Only compute offsets for lots actually drawn, not during camera updates.
  const offsets = []
  function offset(i) {
    if (offsets[i] == null) {
      let dy = (identity(i + ':' + chain) % 11) - 5
      if (i % columns && Math.abs(dy - offset(i - 1)) < 3) dy += dy < 0 ? 5 : -5
      offsets[i] = dy
    }
    return offsets[i]
  }
  return {
    columns,
    edge,
    width: columns * step,
    rowY,
    // Columns run from the outside edge toward the road on either street.
    // Keep the whole row just behind even its highest staggered doorway.
    depth: (i, hovered = false) => rowY(i) - 7 + (hovered ? 0.8 : (i % columns) / columns),
    roofShift: 4,
    height: (count) => top + Math.ceil(count / columns) * pitch + 8,
    door: (i) => ({
      x: first + frontage * (i % columns),
      y: rowY(i) + Math.round(offset(i) * 1.2),
      aisleY: rowY(i) + 17,
    }),
  }
}
// Keep the entire project strip stable, including gaps and aisles.
// Distances from the outside edge are identical in either orientation.
export function overMarket(layout, count, view, camera, distance, y) {
  const x = view.left + distance / view.scale
  const worldY = view.top + camera + y / view.scale
  return (
    count > 0 &&
    x >= layout.edge &&
    x <= Math.min(marketEdge, layout.edge + layout.width) &&
    worldY >= view.top &&
    worldY <= layout.height(count)
  )
}

const palette = [
  0x7961c8, 0xdb7731, 0x2993bb, 0x258576, 0x3c6bd3, 0xd75575, 0x4c7090, 0x9a59ae, 0x449556,
  0xc25e38,
]
export function directCounts(rows) {
  const counts = new Map()
  for (const r of uniqueCalls(rows)) {
    const to = projectAddress(r.to)
    if (to) counts.set(to, (counts.get(to) ?? 0) + 1)
  }
  return counts
}
export function projectType(c) {
  if (/721|1155|nft/i.test(c?.category)) return 'NFTs'
  if (/token|ERC-20/i.test(c?.category)) return 'Tokens'
  return 'Contracts'
}
export function projectMark(entry, id) {
  if (projectType(entry) === 'NFTs') return '◆'
  return entry?.name?.startsWith('0x') ? id.slice(2, 4) : (entry?.name?.[0]?.toUpperCase() ?? '·')
}
// The registry defines membership. Pins and direct activity choose the
// visible set. Retain each selected slot to avoid moving doors every tick.
export function projects(registry, pool, head, watch, previous = []) {
  const pending = directCounts(pool?.rows ?? [])
  const recent = directCounts(head?.rows ?? [])
  const keep = new Set(previous.map((v) => v.address))
  const priority = new Set(watch.map(projectAddress))
  const active = Object.keys(registry).filter(
    (id) =>
      /^0x[0-9a-f]{40}$/.test(id) &&
      id === projectAddress(id) &&
      typeof registry[id]?.name === 'string' &&
      (registry[id].house || recent.has(id) || pending.has(id) || priority.has(id) || keep.has(id)),
  )
  const score = (id) =>
    (priority.has(id) ? 1e9 : 0) +
    (pending.get(id) ?? 0) * 1000 +
    (recent.get(id) ?? 0) +
    // At comparable volumes, favor a recognizable name over a raw address.
    (registry[id].house ? 4000 : registry[id].name.startsWith('0x') ? 0 : 1500) +
    (keep.has(id) ? 0.1 : 0)
  active.sort((a, b) => score(b) - score(a) || a.localeCompare(b))
  const selected = new Set(active.slice(0, capacity))
  const slots = previous
    .slice(0, selected.size)
    .map((v) => (selected.delete(v.address) ? v.address : null))
  for (const id of selected) {
    const empty = slots.indexOf(null)
    if (empty === -1) slots.push(id)
    else slots[empty] = id
  }
  return slots.map((id) => {
    const entry = registry[id]
    const curated = venues.eth.find((v) => v.id === entry.house)
    const nft = projectType(entry) === 'NFTs'
    return {
      id: curated?.id ?? id,
      address: id,
      name: curated?.name ?? entry.name,
      color: curated?.color ?? palette[identity(id) % palette.length],
      icon: curated?.icon || projectMark(entry, id),
      nft,
      logo: logoFor(entry),
    }
  })
}
export function marketIndex(chain, shops) {
  if (chain === 'xmr') return () => -1
  if (!venues[chain]) {
    const ids = new Map(shops.map((s, i) => [s.id, i]))
    return (row) => ids.get(row.activity) ?? 0
  }
  const slots = new Map(
    shops.map((s, i) => [s.address ?? addresses[venues.eth.findIndex((v) => v.id === s.id)], i]),
  )
  return (row) =>
    chain === 'eth' ? (slots.get(projectAddress(row.to)) ?? -1) : doorway(chain, row)
}

// Confirmations can include transactions we never saw in the pool. Reuse
// each block's selection across frames and the handoff to the depot.
export function confirmedHouseFilter(slot) {
  let previous = -1
  let registryRevision = revision
  let select
  return (house) => {
    if (previous === house && registryRevision === revision) return select
    previous = house
    registryRevision = revision
    if (house < 0) return (select = undefined)
    const groups = new WeakMap()
    select = (rows) => {
      let ids = groups.get(rows)
      if (!ids) {
        ids = new Set()
        for (const row of rows) if (slot(row) === house) ids.add(row.id)
        groups.set(rows, ids)
      }
      return ids
    }
    return select
  }
}
