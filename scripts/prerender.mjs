import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { creatorGuide } from './guide.mjs'
import { dirname } from 'node:path'
import { render, sitemap, robots, redirects } from './site.mjs'
import { pages } from '../src/site/metadata.mjs'
const template = readFileSync('dist/index.html', 'utf8')
for (const path of [...Object.keys(pages), '/record', '/404']) {
  const file = path === '/' ? 'dist/index.html' : 'dist' + path + '.html'
  mkdirSync(dirname(file), { recursive: true })
  const html = render(template, path)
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
