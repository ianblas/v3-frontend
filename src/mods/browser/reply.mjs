import { migrate } from './migrate.mjs'

// Handle a whole answer or a copied code block. Never combine runnable snippets.
export function prepareReply(reply) {
  if (typeof reply !== 'string' || reply.length > 262144)
    throw Error('Paste a reply up to 262,144 characters.')
  const blocks = [...reply.matchAll(/^[ \t]*(`{3,6}|~{3,6})[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*\r?$/gm)]
  const parts = blocks.length ? blocks.map((m) => m[2].trim()) : [reply.trim()]
  const candidates = parts.filter((x) => /export\s+default\b/.test(x) && /\bdefineMod\b/.test(x))
  if (candidates.length > 1)
    throw Error('Found multiple extensions. Paste one complete module at a time.')
  if (candidates.length) {
    const source = candidates[0]
    if (source.length > 98304)
      throw Error('Keep the TypeScript file at or below 98,304 characters.')
    return { source, converted: false }
  }
  // Copying rendered chat text often strips Markdown fences. A legacy reply
  // can have prose before its last standalone call. Never discard a suffix.
  const older = parts.flatMap((x) => {
    const starts = [...x.matchAll(/^[ \t]*street\s*\(\s*["']/gm)]
    if (starts.length !== 1) return []
    const prefix = x.slice(0, starts[0].index)
    if (blocks.length && prefix.replace(/\/\/[^\n\r]*/g, '').trim()) return []
    return [x.slice(starts[0].index)]
  })
  if (older.length === 1) return { source: migrate(older[0]), converted: true }
  throw Error('No complete extension found. Paste the full reply or copy the fix request below.')
}
