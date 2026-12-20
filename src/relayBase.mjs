// Only the public HTTP origin is part of the client build. Provider URLs and
// keys belong on the relay. Mod-supplied feeds retain their own endpoints.
export function publicRelay(origin) {
  if (!origin) return '/relay'
  const url = new URL(origin)
  if (url.protocol !== 'https:' || (origin !== url.origin && origin !== url.origin + '/'))
    throw new Error('Expected an HTTPS origin for the public relay')
  return url.origin
}
export const relayBase = publicRelay(import.meta.env?.VITE_RELAY_ORIGIN)
