// Run after building and before deploying. Supply only trusted assets directories
// from earlier releases of the same site. Never copy old HTML or route rules.
import { copyFileSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const sources = process.argv.slice(2)
assert.ok(sources.length > 0 && sources.length <= 2, 'Supply one or two previous assets directories')
for (const source of sources) {
  let added = 0
  for (const file of readdirSync(source, { withFileTypes: true })) {
    if (!file.isFile() || !/^[\w.-]+-[\w-]{8}\.(js|css|wasm)$/.test(file.name)) continue
    const src = join(source, file.name)
    const dest = join('dist/assets', file.name)
    if (existsSync(dest)) {
      assert.ok(readFileSync(src).equals(readFileSync(dest)), 'Asset collision ' + file.name)
      continue
    }
    copyFileSync(src, dest)
    added++
  }
  console.log('Retained', added, 'versioned assets from', source)
}
