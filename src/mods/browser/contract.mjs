import { validate } from '../manifest.mjs'

export function extractSource(reply) {
  if (typeof reply !== 'string' || reply.length > 262144)
    throw Error('Paste a reply up to 262,144 characters.')
  const blocks = [...reply.matchAll(/^[ \t]*```[^\n]*\n([\s\S]*?)^[ \t]*```[ \t]*\r?$/gm)]
  const candidates = (blocks.length ? blocks.map((m) => m[1]) : [reply]).filter(
    (x) => /export\s+default\b/.test(x) && /\bdefineMod\b/.test(x),
  )
  if (candidates.length !== 1)
    throw Error(
      'Paste one complete TypeScript module with export default defineMod(...). Ask the agent for a single index.ts file.',
    )
  const source = candidates[0].trim()
  if (source.length > 98304) throw Error('Keep the TypeScript file at or below 98,304 characters.')
  return source
}

// Only local pasted entries can carry source. Remote catalogs never reach this path.
export function browserMod(source, { manifest, settings = {} }) {
  if (typeof source !== 'string' || !source.length || source.length > 98304)
    throw Error('Invalid extension source.')
  validate(manifest, true)
  if (manifest.network || manifest.provider || manifest.visual || manifest.website)
    throw Error(
      'Use just api, id, name, author, description and version in the browser extension manifest.',
    )
  if (
    !settings ||
    typeof settings !== 'object' ||
    Array.isArray(settings) ||
    Object.keys(settings).length > 24
  )
    throw Error('Invalid extension settings.')
  const controls = {}
  for (const [key, s] of Object.entries(settings)) {
    if (
      !/^[a-zA-Z][\w-]{0,39}$/.test(key) ||
      Object.hasOwn(Object.prototype, key) ||
      !s ||
      typeof s.label !== 'string' ||
      s.label.length > 80
    )
      throw Error('Invalid setting name or label.')
    const { initial, label, choices } = s
    if (typeof initial === 'boolean' && choices === undefined) controls[key] = { initial, label }
    else if (
      Array.isArray(choices) &&
      choices.length <= 32 &&
      choices.every((x) => typeof x === 'string' && x.length <= 60) &&
      choices.includes(initial)
    )
      controls[key] = { initial, label, choices }
    else throw Error('Use a boolean or a list of choices for ' + key + '.')
  }
  return { ...manifest, code: ['layer'], source, controls }
}
export function restoreBrowserMod({ source, controls, code, ...manifest }) {
  return browserMod(source, { manifest, settings: controls })
}

// Treat even interpreter output as untrusted. Never dispatch an arbitrary method,
// style, node or resource from the guest to Pixi.
const arities = {
  moveTo: 2,
  lineTo: 2,
  circle: 3,
  ellipse: 4,
  rect: 4,
  roundRect: 5,
  quadraticCurveTo: 4,
  bezierCurveTo: 6,
  closePath: 0,
}
export function checkedFrame(output) {
  if (
    !output ||
    !Array.isArray(output.hide) ||
    output.hide.length > 64 ||
    !output.hide.every((x) => typeof x === 'string' && x.length <= 160)
  )
    throw Error('Invalid hidden transaction list.')
  if (!Array.isArray(output.layers) || output.layers.length > 8)
    throw Error('Use at most eight graphics layers.')
  let count = 0
  const layers = output.layers.map((commands) => {
    if (commands === null) return null
    if (!Array.isArray(commands) || (count += commands.length) > 1024)
      throw Error('Too many drawing commands. Clear graphics each frame.')
    return commands.map((row) => {
      if (!Array.isArray(row)) throw Error('Invalid drawing command.')
      const [op, ...a] = row
      if (op === 'stroke' || op === 'fill') {
        const style = a[0]
        let color = style?.color ?? style
        if (typeof color === 'string' && /^#[\da-f]{6}$/i.test(color))
          color = parseInt(color.slice(1), 16)
        const alpha = style?.alpha ?? 1,
          width = style?.width ?? 1
        if (
          !Number.isInteger(color) ||
          color < 0 ||
          color > 0xffffff ||
          !Number.isFinite(alpha) ||
          !Number.isFinite(width) ||
          width < 0 ||
          width > 100
        )
          throw Error('Use a numeric RGB color and valid width and alpha.')
        return [
          op,
          { color, alpha: Math.max(0, Math.min(1, alpha)), ...(op === 'stroke' ? { width } : {}) },
        ]
      }
      if (
        typeof op !== 'string' ||
        !Object.hasOwn(arities, op) ||
        a.length !== arities[op] ||
        !a.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e6)
      )
        throw Error('Unsupported or invalid graphics command.')
      if (
        (op === 'circle' && (a[2] < 0 || a[2] > 4096)) ||
        (op === 'ellipse' && a.slice(2).some((r) => r < 0 || r > 4096)) ||
        (op === 'roundRect' && (a[4] < 0 || a[4] > 4096))
      )
        throw Error('Invalid radius.')
      return [op, ...a]
    })
  })
  return { hide: output.hide, layers }
}
