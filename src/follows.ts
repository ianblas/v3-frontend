import type { Chain } from './features'

function followKey(chain: Chain) {
  return chain === 'ltc' ? 'lab-follow-ltc' : 'lab-follow'
}

export function loadFollows(chain: Chain): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(followKey(chain)) || '[]')
    const valid = chain === 'ltc' ? /^[0-9a-f]{64}$/ : /^(?:0x[0-9a-f]{40}|(?:0x)?[0-9a-f]{64})$/
    if (Array.isArray(saved))
      return saved.filter((x) => typeof x === 'string' && valid.test(x)).slice(0, 100)
  } catch {}
  return []
}

export function toggleFollow(chain: Chain, list: string[], id: string) {
  const removing = list.includes(id)
  const next = removing ? list.filter((x) => x !== id) : [id, ...list].slice(0, 100)
  const removed = removing ? id : list[99]
  try {
    localStorage.setItem(followKey(chain), JSON.stringify(next))
    if (removed && removed.length !== 42) {
      const network = chain === 'ltc' ? 'ltc' : removed.startsWith('0x') ? 'eth' : 'btc'
      localStorage.removeItem('lab-row-' + network + removed)
    }
  } catch {}
  return next
}
