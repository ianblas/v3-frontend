const key = 'txstreet.tour.v3'
let seen = false

export function showTour(url, busy = false) {
  const params = url.searchParams
  if (params.get('tour') === '1') return true
  if (
    busy ||
    seen ||
    url.hash ||
    params.has('play') ||
    params.has('mods') ||
    params.has('tour') ||
    ['tx', 'block', 'address'].some((k) => params.has(k))
  )
    return false
  try {
    return typeof window === 'undefined' || !window.localStorage.getItem(key)
  } catch {
    return true
  }
}
export function finishTour() {
  seen = true
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, 'seen')
  } catch {
    /* Session-only when storage is restricted. */
  }
}
