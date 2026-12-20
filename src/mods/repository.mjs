import { endpoint, parseCatalog, maxBytes } from './manifest.mjs'

export function catalogURL(input) {
  const value = input.trim().replace(/\/$/, '')
  const match =
    /^(?:https:\/\/github\.com\/)?([a-z0-9_-]+)\/([a-z0-9_.-]+?)(?:\.git)?(?:@([a-z0-9_.-]+)|\/tree\/([a-z0-9_.-]+))?$/i.exec(
      value,
    )
  if (match) {
    const [, owner, repo, ref, branch] = match
    const parts = [owner, repo, ref || branch || 'HEAD']
    if (parts.some((x) => x === '.' || x === '..')) throw Error('Check the repository path.')
    return 'https://raw.githubusercontent.com/' + parts.join('/') + '/txstreet.json'
  }
  const url = endpoint(value)
  if (!url.toLowerCase().endsWith('.json'))
    throw Error('Enter owner/repo, its GitHub URL, or a direct .json URL.')
  return url
}
export const remoteOptions = {
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  redirect: 'error',
  cache: 'no-store',
}
export async function readBounded(res, limit) {
  if (!res.ok || !res.body) throw Error('Could not load file (HTTP ' + res.status + ').')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = '',
    total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    total += value.byteLength
    if (total > limit) {
      await reader.cancel()
      throw Error('Response exceeds ' + Math.floor(limit / 1024) + ' KB.')
    }
    text += decoder.decode(value, { stream: true })
  }
}
export async function loadCatalog(input, signal) {
  const url = catalogURL(input)
  const response = await fetch(url, {
    ...remoteOptions,
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  return parseCatalog(await readBounded(response, maxBytes))
}
