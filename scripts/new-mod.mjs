import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate, parseCatalog } from '../src/mods/manifest.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const catalog = parseCatalog(readFileSync(join(root, 'mods/txstreet.json'), 'utf8'))

export function createMod(id, type = 'layer', directory = root) {
  if (!['tool', 'layer'].includes(type)) throw Error('Unknown TypeScript starter.')
  const name = id
    ?.split('-')
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ')
  const tool = type === 'tool'
  const manifest = validate(
    {
      api: 1,
      id,
      name,
      author: 'Local creator',
      version: '1.0.0',
      description: tool
        ? 'Open the latest block on either visible street.'
        : 'A little beacon above each visible block.',
    },
    true,
  )
  const target = join(directory, 'extensions', id)
  if (
    catalog.some((m) => m.id === id) ||
    existsSync(target) ||
    existsSync(join(directory, id, 'txstreet.json'))
  )
    throw Error('That mod ID is taken. Choose a new ID.')
  mkdirSync(join(directory, 'extensions'), { recursive: true })
  mkdirSync(target)
  const write = (file, text) =>
    writeFileSync(join(target, file), text.trim() + '\n', { flag: 'wx' })
  const hooks = tool
    ? 'tool: View'
    : `
    layer(_root, _chain, prefs, graphics) {
      const marks = graphics()
      return {
        update(frame) {
          marks.clear()
          const radius = frame.motion && prefs.pulse ? 5 + Math.sin(frame.time * 3) : 5
          for (const target of frame.targets()) {
            if (target.kind !== 'block') continue
            marks.circle(target.x, target.y - target.height / 2 - 8, radius).fill(0x62e5be)
          }
        },
        // The host destroys graphics created under the layer root.
        dispose() { marks.clear() },
      }
    },`
  write(
    'index.ts',
    `import { defineMod } from '../../src/mods/sdk'
${tool ? "import View from './View.svelte'" : ''}
export default defineMod({
  manifest: ${JSON.stringify(manifest, null, 2).replaceAll('\n', '\n  ')},
  settings: { ${tool ? "height: { label: 'Show height', initial: true }" : "pulse: { label: 'Pulse', initial: true }"} },
  hooks: { ${hooks} },
})`,
  )
  if (tool)
    write(
      'View.svelte',
      `<script lang="ts">
  import type { SlotProps } from '../../src/mods/sdk'
  let { host, prefs }: SlotProps = $props()
</script>

{#each host?.visible ?? [] as chain}
  {#if chain === 'btc' || chain === 'eth' || chain === 'ltc'}
    {const head = $derived(host?.heads[chain])}
    <button disabled={!head} onclick={() => head && host?.block(chain, head)}>
      {chain.toUpperCase()} {head ? (prefs.height ? '#' + head.height : 'Open block') : 'Waiting for data'}
    </button>
  {/if}
{/each}`,
    )
  return target
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , id, type = 'layer'] = process.argv
  try {
    if (!id || process.argv.length > 4) throw Error('Usage: npm run mods:new -- my-id [tool|layer]')
    console.log('Created', createMod(id, type))
    console.log('Run npm run dev, then enable your mod in Mods → Discover.')
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
