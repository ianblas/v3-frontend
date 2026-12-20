// Copy only explicitly reviewed, self-contained source. Never execute the input.
import { basename, join, resolve } from 'node:path'
import { cpSync, existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { readRelease } from './mod-catalog.mjs'
const root = fileURLToPath(new URL('../', import.meta.url))
const [input, ...flags] = process.argv.slice(2)
if (!input || flags.some((f) => !['--feature', '--reviewed'].includes(f)))
  throw Error('Use a source directory, with optional --feature and --reviewed flags.')
const source = resolve(input)
const id = basename(source)
if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || !existsSync(join(source, 'index.ts')))
  throw Error('Choose the extension id directory containing index.ts.')
const dest = join(root, 'extensions', id)
if (existsSync(dest) || readRelease(join(root, 'mods')).mods.some((m) => m.id === id))
  throw Error('Existing ID. Review updates in a normal pull request.')
function inspect(path) {
  const stat = lstatSync(path)
  if (stat.isSymbolicLink()) throw Error('No symbolic links in extensions.')
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) {
      if (name.startsWith('.') || name === 'node_modules')
        throw Error('Remove hidden files and dependencies from the submission.')
      inspect(join(path, name))
    }
  } else {
    if (!stat.isFile() || stat.size > 2 ** 20)
      throw Error('Use regular source files up to 1 MiB. Host large media separately.')
    console.log(path.slice(source.length + 1), stat.size + ' bytes')
  }
}
inspect(source)
if (!flags.includes('--reviewed'))
  console.log(
    'Preview only. Review all code, then pass --reviewed to add ' + id + ' to the trusted build.',
  )
else {
  cpSync(source, dest, { recursive: true, force: false, errorOnExist: true })
  if (flags.includes('--feature')) {
    const file = join(root, 'extensions/featured.json')
    const order = JSON.parse(readFileSync(file, 'utf8'))
    writeFileSync(file, JSON.stringify([id, ...order.filter((x) => x !== id)], null, 2) + '\n')
  }
  console.log(
    'Added ' + id + '. Run npm test and npm run build, then preview the mod before merging.',
  )
}
