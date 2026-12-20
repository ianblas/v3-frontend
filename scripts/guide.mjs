import { readFileSync } from 'node:fs'

// The static site and portable catalog both serve public/ as their root.
export function creatorGuide() {
  return readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8').replaceAll(
    '](public/creator/',
    '](creator/',
  )
}
