// Shared with the browser. Only this feed can define reviewed membership and links.
const address = /^0x[a-f0-9]{40}$/
const text = (s, max) =>
  typeof s === 'string' && s.trim() && s.length <= max && !/[\x00-\x1f\x7f]/.test(s)
function site(value) {
  if (!text(value, 512) || !value.startsWith('https://')) return false
  const url = new URL(value)
  return !url.username && !url.password && !url.port && url.hostname.includes('.')
}
export function validate(data) {
  const { version, chainId, revision, entries, projects } = data
  if (
    version !== 1 ||
    chainId !== 1 ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !entries ||
    typeof entries !== 'object' ||
    Array.isArray(entries) ||
    !Array.isArray(projects) ||
    !projects.length ||
    projects.length > 4096
  )
    throw Error('Invalid registry envelope')
  const ids = new Set()
  for (const p of projects) {
    if (
      !text(p.id, 48) ||
      !/^[a-z][a-z0-9-]*$/.test(p.id) ||
      ids.has(p.id) ||
      !text(p.name, 80) ||
      !text(p.note, 512) ||
      !site(p.site) ||
      !Number.isInteger(p.color) ||
      p.color < 0 ||
      p.color > 0xffffff ||
      typeof p.icon !== 'string' ||
      p.icon.length > 8 ||
      !address.test(p.address) ||
      entries[p.address]?.house !== p.id
    )
      throw Error('Invalid project or anchor ' + p.id)
    ids.add(p.id)
  }
  for (const [key, row] of Object.entries(entries)) {
    if (
      !address.test(key) ||
      !ids.has(row.house) ||
      !text(row.name, 96) ||
      !text(row.category, 40) ||
      !text(row.source, 96) ||
      (row.logoURI !== undefined && !site(row.logoURI)) ||
      Object.keys(row).some((k) => !['name', 'category', 'house', 'source', 'logoURI'].includes(k))
    )
      throw Error('Invalid reviewed destination ' + key)
  }
  if (new TextEncoder().encode(JSON.stringify(data)).length > 2 ** 20)
    throw Error('Registry exceeds 1 MiB')
}
