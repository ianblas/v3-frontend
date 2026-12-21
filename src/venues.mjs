import curated from '../relay/contracts.json' with { type: 'json' }

// Slot order determines the doorway in the renderer and the walking path.
export const venues = {
  eth: [
    {
      id: 'usdc',
      name: 'USDC',
      note: 'A dollar stablecoin issued by Circle. Activity here tracks direct calls to its Ethereum token contract.',
      site: 'https://www.circle.com/usdc',
      color: 0x2973bc,
      icon: '',
    },
    {
      id: 'tether',
      name: 'Tether',
      note: 'USD₮ is a dollar stablecoin issued by Tether. This house tracks direct calls to the Ethereum token contract.',
      site: 'https://tether.to/',
      color: 0x198c78,
      icon: '',
    },
    {
      id: 'uniswap',
      name: 'Uniswap',
      note: 'A protocol for swapping tokens and providing liquidity. Other apps also use these contracts, so calls do not identify the app a trader used.',
      site: 'https://uniswap.org/',
      color: 0xcb4680,
      icon: '⇄',
    },
    {
      id: 'weth',
      name: 'WETH',
      note: 'Wrapped Ether makes ETH usable as an ERC-20 token. This contract handles wrapping, unwrapping and transfers.',
      site: 'https://ethereum.org/en/wrapped-eth/',
      color: 0x7352b9,
      icon: 'W',
    },
  ],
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
      color: 0x3278bf,
      icon: '▥',
      site: 'https://litecoinspace.org/',
      note: 'Litecoin Space supplies the pool and blocks. The ID feed does not identify originating projects.',
    },
  ],
}
// Only reviewed Ethereum addresses can join a project. Never group by token name.
const members = new Map()
for (const [address, entry] of Object.entries(curated)) {
  if (!members.has(entry.house)) members.set(entry.house, [])
  members.get(entry.house).push({ address, name: entry.name })
}
const projectsByAddress = new Map()
for (const venue of venues.eth) {
  const contracts = members.get(venue.id) ?? []
  const address =
    venue.id === 'uniswap' ? '0x66a9893cc07d91d95644aedd05d03f95e1dba8af' : contracts[0]?.address
  const project = { ...venue, contracts, address }
  for (const member of contracts) projectsByAddress.set(member.address, project)
}
export function projectInfo(address) {
  return projectsByAddress.get(address?.toLowerCase())
}
export function projectAddress(address) {
  const id = address?.toLowerCase()
  return projectsByAddress.get(id)?.address ?? id
}
export const addresses = venues.eth.map((v) => projectAddress(members.get(v.id)?.[0].address))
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
