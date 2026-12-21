import defaults from '../relay/projects.json' with { type: 'json' }
import { validate } from './validateRegistry.mjs'
import curated from '../relay/contracts.json' with { type: 'json' }

// Slot order determines the doorway in the renderer and the walking path.
export const venues = {
  eth: [...defaults],
  btc: [
    {
      id: 'taproot',
      name: 'Taproot',
      color: 0x227f66,
      icon: 'Ψ',
      note: 'Transactions flagged for Taproot activity.',
    },
    {
      id: 'inscription',
      name: 'Inscriptions',
      aliases: ['Ordinals'],
      color: 0xb15833,
      icon: '▤',
      note: 'Transactions with an inscription pattern in witness data.',
    },
    {
      id: 'op-return',
      name: 'OP_RETURN',
      color: 0x4754a5,
      icon: '</>',
      note: 'Transactions flagged for a data output.',
    },
  ],
  ltc: [
    {
      id: 'litecoin-space',
      name: 'LTC Space',
      aliases: ['Litecoin Space'],
      color: 0x3278bf,
      icon: '▥',
      site: 'https://litecoinspace.org/',
      note: 'Litecoin Space supplies the pool and blocks. The ID feed does not identify originating projects.',
    },
  ],
}
// Only reviewed Ethereum addresses can join a project. Never group by token name.
const projectsByAddress = new Map()
export const addresses = []
export let revision = 0
export function installReviewed(data) {
  validate(data)
  if (data.revision <= revision) return false
  const members = new Map(data.projects.map((p) => [p.id, []]))
  for (const [address, entry] of Object.entries(data.entries))
    members.get(entry.house).push({ address, name: entry.name })
  const projects = data.projects.map((p) => ({ ...p, contracts: members.get(p.id) }))
  // Preserve references held by the renderer. Publish all indexes in one turn.
  projectsByAddress.clear()
  for (const project of projects)
    for (const member of project.contracts) projectsByAddress.set(member.address, project)
  venues.eth.splice(0, venues.eth.length, ...projects)
  addresses.splice(0, addresses.length, ...projects.map((p) => p.address))
  revision = data.revision
  return true
}
installReviewed({ version: 1, chainId: 1, revision: 1, projects: defaults, entries: curated })
export function projectInfo(address) {
  return projectsByAddress.get(address?.toLowerCase())
}
export function projectAddress(address) {
  const id = address?.toLowerCase()
  return projectsByAddress.get(id)?.address ?? id
}
// Providers may replay events during reconnect. Rows without an id are independent.
export function* uniqueCalls(rows) {
  const seen = new Set()
  for (const row of rows) {
    if (row.id && seen.has(row.id)) continue
    if (row.id) seen.add(row.id)
    yield row
  }
}
export function doorway(chain, tx) {
  if (chain === 'eth') return addresses.indexOf(projectAddress(tx.to))
  if (chain === 'btc' && tx.activity) return venues.btc.findIndex((v) => v.id === tx.activity)
  return -1
}
