export const rollupsEnabled = import.meta.env?.VITE_ROLLUPS === '1'
const supported = ['eth', 'btc', 'ltc', 'bch']
const rollups = ['arb', 'base']
export function streetsFromPath(path, enableRollups = rollupsEnabled, registered = []) {
  const match = /^\/v\/([a-z][a-z0-9]{1,9}(?:-[a-z][a-z0-9]{1,9})?)\/?$/i.exec(path)
  const coins =
    match?.[1]
      .toLowerCase()
      .split('-')
      .map((id) => (id === 'arbi' || id === 'arbitrum' ? 'arb' : id)) ?? []
  if (
    !coins.length ||
    new Set(coins).size !== coins.length ||
    coins.some((c) => !supported.includes(c) && !rollups.includes(c) && !registered.includes(c))
  )
    return ['eth', 'btc']
  const visible = enableRollups ? coins : coins.filter((c) => !rollups.includes(c))
  return visible.length ? visible : ['eth', 'btc']
}
export function changeStreet(pair, side, coin, narrow) {
  if (narrow) return [coin]
  if (pair[1 - side] === coin) return [pair[1], pair[0]]
  const next = pair.slice()
  next[side] = coin
  return next
}
export function targetHeight(block, initial) {
  return block.height + 1 + Number(initial.slice(4))
}
export function windowId(chain, block, initial, pool, tab, house) {
  if (house) return chain + ':house:' + house
  if (initial?.startsWith('bus:')) return chain + ':bus:h' + targetHeight(block, initial)
  if (initial) return chain + ':tx:' + initial.toLowerCase()
  if (pool)
    return (
      chain +
      ':' +
      (initial || 'pool') +
      ':' +
      block.id +
      ':' +
      pool.at +
      (pool.source ? ':' + pool.source : '')
    )
  return chain + ':block:' + block.id + ':' + tab
}
