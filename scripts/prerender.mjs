import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { creatorGuide } from './guide.mjs'
import { dirname } from 'node:path'
import { render, sitemap, robots, redirects } from './site.mjs'
import { pages } from '../src/site/metadata.mjs'
const template = readFileSync('dist/index.html', 'utf8')
// Start the real scene early without fetching the static fallback on animated visits.
const preload = readdirSync('dist/assets')
  .filter((file) => /^(drive|launcher)-[\w-]+\.js$/.test(file))
  .map((file) => `<link rel="modulepreload" crossorigin href="/assets/${file}">`)
  .join('\n')
for (const path of [...Object.keys(pages), '/record', '/404']) {
  const file = path === '/' ? 'dist/index.html' : 'dist' + path + '.html'
  mkdirSync(dirname(file), { recursive: true })
  const html = render(
    path === '/' ? template.replace('</head>', preload + '</head>') : template,
    path,
  )
  if (!html.includes('<h1') || !html.includes('property="og:title"'))
    throw new Error('Missing page content for ' + path)
  writeFileSync(file, html)
}
writeFileSync('dist/AGENTS.md', creatorGuide())
writeFileSync('dist/sitemap.xml', sitemap())
writeFileSync('dist/robots.txt', robots)
writeFileSync('dist/_redirects', redirects)
if (process.env.VITE_BETA_ORIGIN) {
  writeFileSync('dist/_headers', '/*\n  X-Robots-Tag: noindex, nofollow\n')
}
