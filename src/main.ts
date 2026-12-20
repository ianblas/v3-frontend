import { startup } from './site/boarding'
import { defaultStreet, syncMetadata } from './site/metadata.mjs'
const path = location.pathname.replace(/\/$/, '') || '/'
if (
  path === '/v' ||
  (path === '/' &&
    (location.hash.startsWith('#rule=') || new URLSearchParams(location.search).has('mods')))
) {
  location.replace(defaultStreet + location.search + location.hash)
} else if (path === '/d/home') {
  location.replace('/' + location.search + location.hash)
} else if (path === '/d/fork') {
  location.replace('/mods?tab=create')
} else if (['/', '/versions', '/d/media'].includes(path) && document.getElementById('launcher')) {
  import('./site/launcher')
} else {
  document.getElementById('launcher-style')?.remove()
  const update = () => {
    document.querySelector('script[type="application/ld+json"]')?.remove()
    syncMetadata()
  }
  if (document.getElementById('launcher')) update()
  else syncMetadata()
  window.addEventListener('txstreetroute', update)
  window.addEventListener('popstate', update)
  import('./boot').catch((error) => {
    if (!startup) throw error
    startup.problem()
    console.error(error)
  })
}
