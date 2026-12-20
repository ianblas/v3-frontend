import curated from '../relay/contracts.json' with { type: 'json' }

// Slot order determines the doorway in the renderer and the walking path.
export const venues = {
  eth: [
    { id: 'usdc', name: 'USDC', color: 0x2973bc, icon: '' },
    { id: 'tether', name: 'Tether', color: 0x198c78, icon: '' },
    { id: 'uniswap', name: 'Uniswap', color: 0xcb4680, icon: '⇄' },
    { id: 'weth', name: 'WETH', color: 0x7352b9, icon: 'W' },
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
      note: 'Litecoin Space supplies the pool and blocks. The ID feed does not identify originating projects.',
    },
  ],
}
export const addresses = venues.eth.map((v) =>
  Object.keys(curated).find((a) => curated[a].house === v.id),
)
export function doorway(chain, tx) {
  if (chain === 'eth') return addresses.indexOf(tx.to?.toLowerCase())
  if (chain === 'btc' && tx.activity) return venues.btc.findIndex((v) => v.id === tx.activity)
  return -1
}
