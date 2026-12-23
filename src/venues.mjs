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
  bch: [
    {
      id: 'cauldron',
      name: 'Cauldron',
      color: 0x6441a5,
      icon: '⚗',
      aliases: ['Cauldron DEX', 'Cauldron Swap', 'Riften Labs'],
      site: 'https://app.cauldron.quest/',
      note: 'Automated exchange for CashTokens and BCH. Matches spends of a Cauldron pool contract, including swaps and withdrawals.',
    },
    {
      id: 'paryon',
      name: 'ParyonUSD',
      color: 0x276f92,
      icon: 'P',
      aliases: ['PUSD'],
      site: 'https://paryonusd.com/',
      note: 'Inputs or outputs in the ParyonUSD token category, including protocol NFTs. A match alone does not identify a loan or swap.',
    },
    {
      id: 'guanaco',
      name: 'Guanaco',
      color: 0xb55539,
      icon: 'G',
      aliases: ['Guanaco DEX', 'Guanaco Swap'],
      site: 'https://www.guanaco.fi/',
      note: 'CashToken exchange with variable pool fee tiers. Matches recognized Guanaco v1 pool spends.',
    },
    {
      id: 'kepler',
      name: 'Kepler-22b',
      color: 0x244b83,
      icon: '🪐',
      aliases: ['Kepler', 'Kepler22b', 'Kepler 22b'],
      site: 'https://www.kepler22b.xyz/',
      note: 'Space colony game on Bitcoin Cash. Matches recognized game funds and maintenance payments paired with chat, Cash Accounts or Guanaco swaps. A swap through Kepler counts here once.',
    },
    {
      id: 'anyhedge',
      name: 'AnyHedge',
      color: 0x176957,
      icon: '↕',
      aliases: ['BCH Bull', 'BCHBull', 'General Protocols'],
      site: 'https://anyhedge.com/',
      note: 'BCH-settled price contracts used by BCH Bull and other apps. Matches AnyHedge v0.12 redemptions. The initiating app is unknown.',
    },
    {
      id: 'moria',
      name: 'Moria',
      color: 0x975d29,
      icon: 'M',
      aliases: [
        'MUSD',
        'Moria USDv1',
        'Moria USD',
        'sMUSD',
        'MITHRIL',
        'Moria Loan',
        'Moria Flask',
      ],
      site: 'https://moria.money/',
      note: 'Moria v2 stablecoins, staked MUSD, Mithril, loan and interest-rate NFTs, and rate oracle activity. Legacy MUSD v1 is marked retired in transaction details.',
    },
    {
      id: 'delphi',
      name: 'Delphi',
      color: 0x315e96,
      icon: '◉',
      aliases: ['Delphi oracle', 'Delphi v2'],
      site: 'https://docs.moria.money/technical/deployment/',
      note: 'BCH/USD price oracle. Matches the Delphi v2 category when no more specific application or asset is identified.',
    },
    {
      id: 'cashfusion',
      name: 'CashFusion',
      color: 0x4c6ba8,
      icon: '⇄',
      site: 'https://cashfusion.org/',
      note: 'Transactions carrying the CashFusion privacy protocol marker. No attempt is made to associate inputs with outputs.',
    },
    {
      id: 'memo',
      name: 'Memo',
      color: 0xb56d34,
      icon: '✎',
      site: 'https://memo.cash/',
      note: 'Recognized Memo social protocol markers for posts, replies, likes and profile activity. Messages are not displayed.',
    },
    {
      id: 'slp',
      name: 'SLP',
      color: 0x874996,
      icon: 'S',
      aliases: ['Simple Ledger Protocol'],
      site: 'https://github.com/simpleledger/slp-specifications',
      note: 'Simple Ledger Protocol markers on Bitcoin Cash. Token validity is not checked.',
    },
    {
      id: 'payments',
      name: 'Transfers',
      color: 0x228a68,
      icon: '↗',
      note: 'BCH transactions with no detected CashToken, known contract or OP_RETURN output. These may include change or self-transfers.',
    },
    {
      id: 'cashtokens',
      name: 'CashTokens',
      color: 0x7356af,
      icon: '◆',
      note: 'Transactions spending or creating a BCH token output, including NFT and fungible token activity.',
    },
    {
      id: 'op-return',
      name: 'OP_RETURN',
      color: 0x3271ab,
      icon: '</>',
      note: 'Data outputs without a recognized project or token marker.',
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
const cashNames = new Map(venues.bch.map((v) => [v.id, v.name]))
export function cashName(activity) {
  return (
    cashNames.get(activity) ?? (activity === 'coinbase' ? 'Coinbase' : activity || 'Unclassified')
  )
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
  if ((chain === 'btc' || chain === 'bch') && tx.activity)
    return venues[chain].findIndex((v) => v.id === tx.activity)
  return -1
}
