import { venues } from '../venues.mjs'

// The network and page survive a reload without creating any saved street windows.
export function explorerRoute(hash) {
  const [id, view = '', height, ...rest] = hash.slice(1).split('/')
  if (id === 'xmr')
    return {
      chain: id,
      page: !height && ['stats', 'charts', 'mempool'].includes(view) ? view : 'overview',
      height: 0,
    }
  if (id !== 'bch' && id !== 'btc' && id !== 'ltc' && id !== 'eth')
    return { chain: 'eth', page: 'overview', height: 0 }
  const chain = id
  if (
    chain === 'eth' &&
    view === 'projects' &&
    !rest.length &&
    /^0x[a-f0-9]{40}$/.test(height ?? '')
  )
    return { chain, page: 'projects', height: 0, project: height }
  if (
    chain !== 'eth' &&
    view === 'activity' &&
    !rest.length &&
    venues[chain].some((shop) => shop.id === height)
  )
    return { chain, page: 'activity', height: 0, shop: height }
  const next = view === 'next' && !rest.length && /^[1-9]\d{0,14}$/.test(height ?? '')
  const sections = ['stats', 'charts', 'mempool', ...(chain === 'eth' ? ['projects'] : [])]
  const page = next || (height === undefined && sections.includes(view)) ? view : 'overview'
  return { chain, page, height: next ? Number(height) : 0 }
}

export function addHead(history, block) {
  const older = history.filter((old) => old.height < block.height)
  if (older[0]?.height === block.height - 1 && older[0].id !== block.parent) return [block]
  return [block, ...older].slice(0, 12)
}
