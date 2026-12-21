import {
  readdirSync,
  existsSync,
  cpSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
} from 'node:fs'
import { creatorGuide } from './guide.mjs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCatalog } from '../src/mods/manifest.mjs'
import { promote, readRelease } from './mod-catalog.mjs'
const root = fileURLToPath(new URL('../', import.meta.url))
const folder = join(root, 'mods')
const [mode, file, ...args] = process.argv.slice(2)
try {
  if (mode === 'check') {
    const mods = file ? parseCatalog(readFileSync(file, 'utf8')) : readRelease(folder).mods
    if (!file) {
      const extensions = join(root, 'extensions')
      const ids = readdirSync(extensions).filter((id) =>
        existsSync(join(extensions, id, 'index.ts')),
      )
      const featured = JSON.parse(readFileSync(join(extensions, 'featured.json'), 'utf8'))
      if (
        !Array.isArray(featured) ||
        new Set(featured).size !== featured.length ||
        featured.some((id) => !ids.includes(id))
      )
        throw Error('Check extensions/featured.json.')
      if (mods.some((m) => ids.includes(m.id))) throw Error('Duplicate code and JSON mod id.')
      console.log('Code extension folders · ' + ids.join(', '))
    }
    console.log('Valid mods · ' + mods.map((m) => m.id + '@' + m.version).join(', '))
  } else if (mode === 'promote' && file) {
    console.log(promote(folder, file, args))
  } else if (mode === 'pack' && file) {
    readRelease(folder)
    const dest = resolve(file)
    mkdirSync(dest)
    for (const file of ['txstreet.json', 'featured.json'])
      copyFileSync(join(folder, file), join(dest, file))
    writeFileSync(join(dest, 'AGENTS.md'), creatorGuide())
    for (const file of ['manifest.mjs', 'effects.mjs'])
      copyFileSync(join(root, 'src/mods', file), join(dest, file))
    cpSync(join(root, 'public/creator'), join(dest, 'creator'), { recursive: true })
    copyFileSync(join(root, 'public/llms.txt'), join(dest, 'llms.txt'))
    mkdirSync(join(dest, 'extensions'))
    for (const file of ['destruction', 'lightning']) {
      cpSync(join(root, 'extensions', file), join(dest, 'extensions', file), { recursive: true })
    }
    mkdirSync(join(dest, 'src/mods'), { recursive: true })
    for (const file of [
      'sdk.ts',
      'effects.mjs',
      'effectLayer.ts',
      'assets.mjs',
      'types.ts',
      'services.mjs',
    ]) {
      copyFileSync(join(root, 'src/mods', file), join(dest, 'src/mods', file))
    }
    mkdirSync(join(dest, 'examples'))
    cpSync(join(root, 'examples/builder-lab'), join(dest, 'examples/builder-lab'), {
      recursive: true,
    })
    const portable = readFileSync(join(root, 'scripts/mod-catalog.mjs'), 'utf8').replace(
      '../src/mods/manifest.mjs',
      './manifest.mjs',
    )
    writeFileSync(join(dest, 'catalog.mjs'), portable)
    writeFileSync(
      join(dest, 'check.mjs'),
      "import {readRelease,promote} from './catalog.mjs'\nconst [file,...args]=process.argv.slice(2)\nif(file) console.log(promote('.',file,args))\nconsole.log(readRelease('.').mods.map(m=>m.id+'@'+m.version))\n",
    )
    mkdirSync(join(dest, '.github'))
    copyFileSync(
      join(folder, 'PULL_REQUEST_TEMPLATE.md'),
      join(dest, '.github/PULL_REQUEST_TEMPLATE.md'),
    )
    console.log('Prepared standalone catalog in ' + dest)
  } else
    throw Error(
      'Usage: check [file] | promote file [id] [--feature] [--update] [--dry-run] | pack new-directory',
    )
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
