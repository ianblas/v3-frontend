import { projectInfo, venues } from './venues.mjs'

// Parsing and partial matches stay in the browser. Never lowercase Base58.
export function addressFor(chain, value) {
  if (chain === 'eth')
    return /^(?:0x)?[a-f0-9]{40}$/i.test(value) ? '0x' + value.slice(-40).toLowerCase() : ''
  if (chain !== 'btc' && chain !== 'ltc') return ''
  const prefix = chain === 'btc' ? 'bc1' : 'ltc1'
  const lower = value.toLowerCase()
  if (lower.startsWith(prefix))
    return (value === lower || value === value.toUpperCase()) &&
      lower.length <= 90 &&
      /^[ac-hj-np-z02-9]{11,}$/.test(lower.slice(prefix.length))
      ? lower
      : ''
  return (chain === 'btc' ? /^[13]/ : /^[LM3]/).test(value) &&
    /^[1-9A-HJ-NP-Za-km-z]{26,35}$/.test(value)
    ? value
    : ''
}

export function hashFor(chain, value) {
  if (!/^(0x)?[a-f0-9]{64}$/i.test(value)) return ''
  const bare = value.slice(-64).toLowerCase()
  if (chain === 'eth') return '0x' + bare
  return value.length === 64 ? bare : ''
}

export function blockHeight(value) {
  if (!/^#?\s*(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3})$/.test(value)) return
  const n = Number(value.replace(/[#\s,]/g, ''))
  if (n <= 4294967295) return n
}

// Street-specific activity and data sources are not contract addresses.
const searchKey = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
export function shopMatches(value, networks) {
  const query = searchKey(value)
  if (query.length < 2 || blockHeight(value) != null) return []
  const results = []
  for (const { symbol, name, shops } of networks) {
    const keys = [symbol, name].map(searchKey)
    for (const shop of shops ?? [{ id: 'network', name }]) {
      const labels = [shop.name, shop.id, ...(shop.aliases ?? [])].map(searchKey)
      const terms = [...labels, ...keys.flatMap((k) => labels.map((l) => k + l))]
      const rank = terms.includes(query)
        ? 3
        : terms.some((t) => t.startsWith(query))
          ? 2
          : labels.some((t) => t.includes(query))
            ? 1
            : 0
      if (rank)
        results.push({
          kind: /** @type {const} */ ('shop'),
          chain: symbol,
          id: shop.id,
          name: shop.name,
          rank,
          note: name + (shop.site && symbol !== 'bch' ? ' · Data source' : ' · Activity'),
        })
    }
  }
  return results.sort((a, b) => b.rank - a.rank)
}

// Bound an interactive prefix search even when a full BTC inventory is loaded.
export function localMatches(chain, value, history, pool, followed, registry) {
  const results = new Map()
  function add(kind, id, note, block = undefined) {
    const key = kind + ':' + id
    if (!results.has(key)) results.set(key, { chain, kind, id, note, block })
  }
  function addProject(project) {
    if (project && registry[project.address])
      add(
        'project',
        project.address,
        project.contracts.length === 1
          ? 'Project · 1 address'
          : 'Project · ' + project.contracts.length + ' addresses',
      )
  }
  if (!value) {
    if (history[0]) add('block', history[0].id, 'Latest observed', history[0])
    for (const id of followed.slice(0, 2)) add(id.length === 42 ? 'address' : 'tx', id, 'Following')
    return [...results.values()]
  }
  const h = blockHeight(value)
  if (h != null) {
    const b = history.find((b) => b.height === h)
    if (b || chain !== 'xmr') add('block', b?.id ?? String(h), b ? 'Observed' : 'Look up height', b)
  }
  const address = addressFor(chain, value)
  if (address) {
    add('address', address, registry[address]?.category ?? 'Look up address')
    if (chain === 'eth' && projectInfo(address)?.contracts.length > 1)
      addProject(projectInfo(address))
    return [...results.values()]
  }
  const hash = hashFor(chain, value)
  const key = value.toLowerCase()
  const digits = key.replace(/^0x/, '')
  const canMatch = /^[a-f0-9]{6,64}$/.test(digits) && (!key.startsWith('0x') || chain === 'eth')
  if (canMatch) {
    const prefix = (chain === 'eth' ? '0x' : '') + digits
    const matches = (id) => id?.startsWith(prefix)
    for (const b of history) {
      if (matches(b.id)) add('block', b.id, 'Observed', b)
      for (const tx of b.rows) {
        if (matches(tx.id)) add('tx', tx.id, 'Block #' + b.height.toLocaleString('en-US'), b)
        if (chain === 'eth' && !hash)
          for (const id of [tx.from, tx.to]) if (matches(id)) add('address', id, 'Observed')
        if (results.size >= 8) break
      }
      if (results.size >= 8) break
    }
    for (const id of followed)
      if (matches(id)) add(id.length === 42 ? 'address' : 'tx', id, 'Following')
    if (pool && results.size < 8) {
      for (const id of pool.ids) {
        if (matches(id)) add('tx', id, 'Pending')
        if (results.size >= 8) break
      }
      if (chain === 'eth' && !hash && results.size < 8) {
        for (const tx of pool.rows) {
          for (const id of [tx.from, tx.to]) if (matches(id)) add('address', id, 'Pending activity')
          if (results.size >= 8) break
        }
      }
    }
  }
  if (chain === 'eth' && key.length >= 2 && h == null && !hash) {
    // Search the reviewed groups before limiting individual contract hits. A
    // shared display name on an observed token is never evidence of membership.
    const prefix = canMatch ? '0x' + digits : key
    const groups = []
    for (const project of venues.eth) {
      const name = project.name.toLowerCase()
      const rank =
        name === key || project.id === key
          ? 4
          : name.startsWith(key) || project.id.startsWith(key)
            ? 3
            : name.includes(key) || project.id.includes(key)
              ? 2
              : project.contracts.some(
                    (c) => c.address.startsWith(prefix) || c.name.toLowerCase().includes(key),
                  )
                ? 1
                : 0
      if (rank) groups.push({ project, rank })
    }
    groups.sort((a, b) => b.rank - a.rank)
    const contracts = Object.entries(registry).filter(
      ([id, c]) =>
        id.startsWith(prefix) || c.name.toLowerCase().includes(key) || c.house?.includes(key),
    )
    const rank = (id, c) =>
      Number(!!projectInfo(id)) * 8 +
      Number(c.name.toLowerCase() === key) * 4 +
      Number(c.source === 'TxStreet') * 2 +
      Number(c.name.toLowerCase().startsWith(key))
    contracts.sort(([a, left], [b, right]) => rank(b, right) - rank(a, left))
    for (const { project, rank } of groups) if (rank > 1) addProject(project)
    // Preserve the individual destination for a contract-specific query.
    if (contracts.length && groups[0]?.rank === 1)
      add('address', contracts[0][0], contracts[0][1].category)
    for (const { project, rank } of groups) if (rank === 1) addProject(project)
    for (const [id, c] of contracts.slice(0, 8)) add('address', id, c.category)
  }
  return [...results.values()].slice(0, 8)
}

export function isRequestedBlock(chain, ref, data) {
  return (
    !!data &&
    !!data.id &&
    hashFor(chain, data.id) === data.id &&
    Number.isSafeInteger(data.height) &&
    data.height >= 0 &&
    (data.id === ref || String(data.height) === ref) &&
    data.limit > 0 &&
    Array.isArray(data.rows) &&
    data.rows.every((row) => row?.id && hashFor(chain, row.id) === row.id) &&
    new Set(data.rows.map((row) => row.id)).size === data.rows.length
  )
}
