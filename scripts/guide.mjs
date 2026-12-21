import { readFileSync } from 'node:fs'

// The static site and portable catalog both serve public/ as their root.
export function creatorGuide() {
  const guide = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8').replaceAll(
    '](public/creator/',
    '](creator/',
  )
  const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  return [
    guide,
    '## Lightning Strike',
    'extensions/lightning/index.ts',
    '```ts',
    source('extensions/lightning/index.ts'),
    '```',
    'src/mods/effects.mjs',
    '```js',
    source('src/mods/effects.mjs'),
    '```',
    'src/mods/effectLayer.ts',
    '```ts',
    source('src/mods/effectLayer.ts'),
    '```',
    '## SDK reference',
    'src/mods/sdk.ts',
    '```ts',
    source('src/mods/sdk.ts'),
    '```',
  ].join('\n')
}
