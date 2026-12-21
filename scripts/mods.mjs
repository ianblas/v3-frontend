import { mkdirSync, cpSync, copyFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { creatorGuide } from './guide.mjs'
import { checkExtensions } from './check-extensions.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const [mode, file, ...args] = process.argv.slice(2)
const ids = checkExtensions(root)
if (mode === 'check' && !file) {
  console.log('Extensions:', ids.join(', '))
} else if (mode === 'pack' && file && !args.length) {
  const dest = resolve(file)
  mkdirSync(dest)
  writeFileSync(join(dest, 'AGENTS.md'), creatorGuide())
  for (const [from, to] of [
    ['scripts/check-extensions.mjs', 'check.mjs'],
    ['public/llms.txt', 'llms.txt'],
    ['mods/PULL_REQUEST_TEMPLATE.md', '.github/PULL_REQUEST_TEMPLATE.md'],
    ['src/mods/manifest.mjs', 'manifest.mjs'],
    ...['sdk.ts', 'assets.mjs', 'types.ts', 'services.mjs', 'visuals.mjs'].map((f) => [
      'src/mods/' + f,
      'src/mods/' + f,
    ]),
    ['extensions/featured.json', 'extensions/featured.json'],
  ]) {
    mkdirSync(join(dest, to, '..'), { recursive: true })
    copyFileSync(join(root, from), join(dest, to))
  }
  for (const dir of ['extensions/destruction', 'examples/builder-lab', 'examples/block-marker'])
    cpSync(join(root, dir), join(dest, dir), { recursive: true })
  console.log('Prepared standalone extension library in', dest)
} else throw Error('Use npm run check:mods or npm run mods:pack -- new-directory')
