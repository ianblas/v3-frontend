import { creatorGuide } from './scripts/guide.mjs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { render, robots, sitemap } from './scripts/site.mjs'
import { pages } from './src/site/metadata.mjs'
const publicPages = {
  name: 'txstreet-public-pages',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      if (!ctx.server) return html
      return render(html, new URL(ctx.originalUrl || ctx.path, 'http://localhost').pathname)
    },
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/AGENTS.md') {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        return res.end(creatorGuide())
      }
      if (req.url === '/sitemap.xml' || req.url === '/robots.txt') {
        const xml = req.url === '/sitemap.xml'
        res.setHeader('Content-Type', xml ? 'application/xml' : 'text/plain')
        return res.end(xml ? sitemap() : robots)
      }
      next()
    })
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname.replace(/\/$/, '')
      if (path && Object.hasOwn(pages, path)) req.url = path + '.html' + url.search
      else if (/^\/[^/]+\/(tx|block|address)\//.test(path)) req.url = '/record.html' + url.search
      next()
    })
  },
}
export default defineConfig({
  plugins: [svelte(), publicPages],
  worker: { format: 'es' },
  server: {
    watch: { ignored: ["**/relay/data/**"] },
    proxy: {
      '^/relay/(?!(?:contracts|projects)[.]json)': {
        ws: true,
        target: process.env.TXSTREET_RELAY || 'http://127.0.0.1:5183',
        rewrite: (p) => p.slice(6),
      },
    },
  },
})
