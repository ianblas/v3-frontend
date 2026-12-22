import { readShare } from '../sharing.mjs'

// Vite builds the browser code, while Node prerenders the same metadata.
const preview = import.meta.env?.VITE_BETA_ORIGIN ?? globalThis.process?.env?.VITE_BETA_ORIGIN
export const origin = preview || 'https://txstreet.com'
if (preview && (new URL(origin).origin !== origin || !origin.startsWith('https://')))
  throw new Error('Expected an HTTPS origin for the beta site')
export const networks = {
  btc: 'Bitcoin',
  eth: 'Ethereum',
  ltc: 'Litecoin',
  bch: 'Bitcoin Cash',
  xmr: 'Monero',
}
export const defaultStreet = '/v/eth-btc'
export const pages = {
  '/': {
    title: 'Live Bitcoin & Ethereum Transaction Visualizer | TxStreet',
    description:
      'Watch Bitcoin and Ethereum transactions live, side by side. Compare mempools, check fees and follow a transaction into a block. Also supports Litecoin, Bitcoin Cash and Monero.',
  },
  '/mods': {
    title: 'TxStreet Mods | Customize the Blockchain Visualizer',
    description:
      'Play Destruction Mode, install a TxStreet mod or build your own blockchain visualization with TypeScript and a prompt for your coding agent.',
  },
  '/explorer': {
    title: 'Blockchain Explorer | Bitcoin, Ethereum and Litecoin | TxStreet',
    description:
      'Explore transactions and blocks across Bitcoin, Ethereum, Litecoin, Bitcoin Cash and Monero. Inspect live mempools, fees, block history and network charts.',
  },
  '/versions': {
    title: 'Other Versions of TxStreet | Community Visualizers',
    description:
      'Discover TxCity.io, GasWithFriends and Tx.Town, three community forks of TxStreet, plus independent projects VeilStreet and ORE Quarry.',
  },
  '/characters': {
    title: 'Transaction Character Gallery | TxStreet',
    description:
      'Meet the characters of TxStreet. See how transaction IDs determine appearance and explore the rare characters you can spot on the street.',
  },
  '/d/media': {
    title: 'TxStreet in the Media | Videos, Articles and Community Posts',
    description:
      'Explore coverage of TxStreet, from the original Bitcoin bus station to Ethereum upgrades, Litecoin and community recordings of busy streets.',
  },
}
const chains = Object.keys(networks)
const streets = chains.flatMap((a) => [[a], ...chains.filter((b) => b !== a).map((b) => [a, b])])
for (const ids of streets) {
  const name = ids.map((id) => networks[id]).join(' & ')
  const chain = ids[0]
  const detail =
    chain === 'eth' ? 'gas fees and smart contract activity' : 'fee rates and block weight'
  pages['/v/' + ids.join('-')] = {
    title:
      name +
      (ids.length === 1 ? ' Mempool & Transaction Visualizer' : ' Live Transaction Comparison') +
      ' | TxStreet',
    description:
      ids.length === 1
        ? 'Watch ' +
          name +
          ' transactions move from the mempool to a block. Explore ' +
          detail +
          ', inspect transactions and follow confirmations.'
        : 'Compare ' +
          name.replace(' & ', ' and ') +
          ' transactions side by side on TxStreet. Explore pending activity, block capacity and fees as new blocks arrive.',
  }
}
export function siteMeta(path) {
  path = path.replace(/\/$/, '').toLowerCase() || '/'
  const page = Object.hasOwn(pages, path) ? pages[path] : undefined
  if (page) {
    // Both pane orders can be shared. Index each comparison once.
    const pair = path.startsWith('/v/') ? path.slice(3).split('-') : []
    const canonical = pair.length === 2 ? '/v/' + pair.sort().join('-') : path
    return {
      ...page,
      path,
      canonical: origin + canonical,
      url: origin + path,
      index: !preview,
    }
  }
  if (path !== '/record' && !path.startsWith('/v/') && readShare(path) === undefined)
    return {
      title: 'Page not found | TxStreet',
      description: 'This page could not be found. Return to TxStreet or open the live visualizer.',
      index: false,
      missing: true,
    }
  return {
    title: 'TxStreet | Blockchain Explorer',
    description: 'Inspect a transaction, block or address and open it in the TxStreet visualizer.',
    index: false,
  }
}

// Keep the head in sync with the history API. Never publish query strings or mod settings.
export function syncMetadata() {
  const item = readShare(location.pathname)
  const meta = siteMeta(location.pathname)
  const kind = item?.kind === 'tx' ? 'transaction' : item?.kind
  const label =
    item && (item.id.length <= 18 ? item.id : item.id.slice(0, 10) + '…' + item.id.slice(-6))
  const title = item ? networks[item.chain] + ' ' + kind + ' ' + label + ' | TxStreet' : meta.title
  const description = item
    ? 'Explore ' + networks[item.chain] + ' ' + kind + ' ' + item.id + ' on TxStreet.'
    : meta.description
  const url =
    meta.canonical || (item && origin + '/' + item.chain + '/' + item.kind + '/' + item.id)
  document.title = title
  const canonical = document.querySelector('link[rel=canonical]') || document.createElement('link')
  if (url) {
    canonical.rel = 'canonical'
    canonical.href = url
    if (!canonical.isConnected) document.head.append(canonical)
  } else canonical.remove()
  const set = (key, value) => {
    const attr = key.startsWith('og:') ? 'property' : 'name'
    const tag =
      document.head.querySelector('meta[' + attr + '="' + key + '"]') ||
      document.createElement('meta')
    if (!value) {
      tag.remove()
      return
    }
    tag.setAttribute(attr, key)
    tag.content = String(value)
    if (!tag.isConnected) document.head.append(tag)
  }
  set('robots', meta.index ? 'index,follow,max-image-preview:large' : 'noindex,follow')
  set('description', description)
  set('og:url', url)
  for (const key of ['og:', 'twitter:']) {
    set(key + 'title', title)
    set(key + 'description', description)
  }
}
