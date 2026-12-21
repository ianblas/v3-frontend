import { readFileSync } from 'node:fs'
import { browserInstructions } from '../src/mods/prompts.mjs'

// The static site and portable catalog both serve public/ as their root.
export function creatorGuide() {
  const guide = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8').replaceAll(
    '](public/creator/',
    '](creator/',
  )
  if (!guide.includes(browserInstructions))
    throw Error('Sync the browser prompt in AGENTS.md with src/mods/prompts.mjs before publishing.')
  const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  return [
    guide,
    '## SDK reference',
    'src/mods/sdk.ts',
    '```ts',
    source('src/mods/sdk.ts'),
    '```',
  ].join('\n')
}
