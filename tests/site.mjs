import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { render, sitemap, robots, redirects } from '../scripts/site.mjs'
import { origin, siteMeta, pages } from '../src/site/metadata.mjs'
import { showTour, finishTour } from '../src/site/tour.mjs'
const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const html = (path) => render(template, path)
test('public routes have crawlable content, unique metadata and valid local assets without JavaScript', () => {
  const titles = new Set(),
    descriptions = new Set()
  for (const path of Object.keys(pages)) {
    const page = html(path),
      meta = siteMeta(path)
    assert.equal((page.match(/<title>/g) || []).length, 1)
    assert.equal((page.match(/<h1/g) || []).length, 1)
    assert(page.includes('rel="canonical" href="' + meta.canonical + '"'))
    assert(page.includes('property="og:url" content="' + meta.canonical + '"'))
    assert(page.includes('name="twitter:card" content="summary_large_image"'))
    assert(page.includes('property="og:image" content="' + origin + '/site/street.jpg"'))
    assert(page.includes('href="/icons/favicon-32x32.png"'))
    assert(!page.includes('Street Lab'))
    assert(!titles.has(meta.title))
    assert(!descriptions.has(meta.description))
    titles.add(meta.title)
    descriptions.add(meta.description)
    if (meta.canonical === meta.url) {
      const schema = JSON.parse(
        page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1],
      )
      assert.equal(schema.url, meta.url)
      assert.equal(schema.name, path === '/' ? 'TxStreet' : meta.title)
    }
    for (const [, url] of page.matchAll(/(?:href|src)="(\/(?:art|icons|site)\/[^"]+)"/g)) {
      assert(existsSync(new URL('../public' + url, import.meta.url)), url)
    }
  }
})
test('the sitemap lists each comparison once and excludes record pages and private parameters', () => {
  const xml = sitemap()
  for (const id of ['eth', 'btc', 'ltc', 'btc-eth', 'btc-ltc', 'eth-ltc'])
    assert(xml.includes('/v/' + id + '</loc>'))
  assert(!/eth-btc|ltc-btc|ltc-eth|tx\/|[?#]/.test(xml.slice(xml.indexOf('<urlset'))))
  assert.equal(siteMeta('/v/eth-btc').canonical, siteMeta('/v/btc-eth/').canonical)
  assert(xml.includes('/versions</loc>'))
  assert(robots.includes('Sitemap: ' + origin + '/sitemap.xml'))
  for (const path of ['/record', '/eth/tx/bad', '/unknown', '/d/fork']) {
    assert(html(path).includes('noindex,follow'))
    assert(!html(path).includes('rel="canonical"'))
  }
  assert(redirects.includes('/d/fork /mods?tab=create'))
})
test('launcher promotes mods, credits forks separately, retains the media archive and network shortcuts', () => {
  const home = html('/')
  assert(home.includes('href="/mods?tab=create"'))
  assert(home.includes('href="/versions"'))
  const nav = home.split('<header>')[1].split('</header>')[0]
  assert(nav.includes('href="/explorer"'))
  assert(!/github|t\.me|versions|media/.test(nav))
  assert(!home.split('<footer')[1].includes('/v/'))
  assert(!home.includes('/d/fork') && !home.includes('/characters'))
  assert.equal((html('/d/media').match(/<li>/g) || []).length, 18)
  const [forks, independent] = html('/versions').split('Inspired by TxStreet')
  for (const name of ['GasWithFriends', 'TxCity.io', 'Tx.Town', 'Rebuilding'])
    assert(forks.includes(name))
  for (const name of ['VeilStreet', 'ORE Quarry']) assert(independent.includes(name))
  const manifest = JSON.parse(
    readFileSync(new URL('../public/manifest.webmanifest', import.meta.url)),
  )
  assert.deepEqual(manifest.shortcuts.map((x) => x.url).sort(), ['/v/btc', '/v/eth', '/v/ltc'])
  for (const icon of manifest.icons)
    assert(existsSync(new URL('../public' + icon.src, import.meta.url)))
})
test('first visit tutorial respects focused links, stored workspaces and manual replay', () => {
  const visit = (suffix = '', busy = false) => showTour(new URL('/v/eth' + suffix, origin), busy)
  assert(visit())
  for (const suffix of [
    '?tx=abc',
    '?block=abc',
    '?address=abc',
    '?mods=off',
    '#rule=abc',
    '?tour=0',
  ])
    assert(!visit(suffix))
  assert(!visit('', true))
  finishTour()
  assert(!visit())
  assert(visit('?tour=1', true))
})

import { readyState } from '../src/site/firstFrame.mjs'
test('the loading screen waits for rendered street frames and handles a feed timeout', () => {
  for (const path of ['/', '/mods', '/explorer', '/record', '/versions'])
    assert(!html(path).includes('id="boarding"'))
  assert.equal((html('/v/btc-eth').match(/class="lane"/g) || []).length, 2)
  assert.equal(readyState(0, true, true, true).ready, false)
  assert.equal(readyState(1, false, false, false).ready, false)
  assert.equal(readyState(2, false, false, false).ready, false)
  assert.equal(readyState(3, false, false, false).state, 'ready')
  assert.equal(readyState(1, true, false, false).state, 'limited')
  assert.equal(readyState(1, false, false, true).state, 'limited')
  assert.equal(readyState(2, false, true, false).label, 'Blocks only')
  assert.equal(readyState(2, false, false, true).label, 'Blocks only')
})

import { addHead, explorerRoute } from '../src/site/explorer.mjs'
test('explorer locations keep the chosen chain, section and forecast height', () => {
  assert.deepEqual(explorerRoute('#btc/next/921127'), {
    chain: 'btc',
    page: 'next',
    height: 921127,
  })
  for (const c of ['eth', 'btc', 'ltc'])
    for (const view of ['mempool', 'stats', 'charts']) {
      assert.deepEqual(explorerRoute('#' + c + '/' + view), { chain: c, page: view, height: 0 })
    }
  assert.equal(explorerRoute('#eth/projects').page, 'projects')
  for (const invalid of [
    '#abc/next/2',
    '#btc/projects',
    '#ltc/next/0',
    '#eth/next/3.1',
    '#eth/next/12/a',
    '#eth/next/1e6',
    '#ltc/charts/extra',
  ])
    assert.equal(explorerRoute(invalid).page, 'overview')
})
test('the street and explorer discard conflicting parent history and cap recent heads', () => {
  let history = []
  for (let i = 1; i <= 20; i++)
    history = addHead(history, { height: i, id: String(i), parent: String(i - 1) })
  assert.equal(history.length, 12)
  const replacement = { height: 20, id: '20b', parent: '19' }
  assert.equal(addHead(history, replacement)[0], replacement)
  const fork = { height: 21, id: '21', parent: '20b' }
  assert.deepEqual(addHead(history, fork), [fork])
})
test('the launcher keeps a static fallback and loads animation only on the homepage', () => {
  const home = html('/')
  assert(home.includes('<canvas hidden>'))
  assert(home.includes('<noscript><img src="/site/boulevard.webp"'))
  assert(!home.replace(/<noscript>.*?<\/noscript>/gs, '').includes('/site/boulevard.webp'))
  assert.doesNotMatch(home, /class="(?:playback|tour)"|Take a quick tour|Play street preview/)
  assert(!home.includes('<video'))
  assert(!html('/explorer').includes('/site/boulevard.webp'))
  assert(!html('/explorer').includes('<canvas'))
})

test('missing pages offer recovery and custom street and record paths keep the router', () => {
  for (const path of Object.keys(pages).filter((p) => p.startsWith('/v/'))) {
    const rule = redirects.indexOf(path + ' ' + path + ' 200')
    assert.ok(rule >= 0 && rule < redirects.indexOf('/v/:street /record 200'))
  }
  assert.match(html('/404'), /Page not found/)
  assert.match(html('/404'), /noindex,follow/)
  assert.match(html('/404'), /href="\/v\/eth-btc"/)
  assert.equal(siteMeta('/missing-page').missing, true)
  for (const path of ['/v/abc', '/v/abc-eth', '/record', '/eth/block/100', '/mods'])
    assert.ok(!siteMeta(path).missing)
})

test('landing guide links to search and disabled-mod recovery', () => {
  const home = html('/')
  const guide = home.split('id="help-title"')[1].split('</section>')[0]
  assert.match(guide, /href="\/explorer"/)
  assert.match(guide, /href="\/mods\?mods=off"/)
  for (const path of ['/', '/versions', '/d/media']) {
    const footer = html(path).split('<footer')[1].split('</footer>')[0]
    assert.doesNotMatch(footer, /Report a bug|issues\/new/i)
    assert.match(footer, /x.com\/txstreetCom/)
  }
  assert.match(home, /aria-label="Launch visualizer"/)
})

test('network pages are reachable from the launcher without scripting', () => {
  for (const id of ['btc', 'eth', 'ltc']) {
    assert(html('/').includes('href="/v/' + id + '"'))
    assert(html('/v/' + id).includes('#boarding{display:none}'))
  }
  for (const pair of ['btc-eth', 'btc-ltc', 'eth-ltc']) {
    assert(html('/explorer').includes('href="/v/' + pair + '"'))
    assert(html('/v/' + pair.split('-')[0]).includes('href="/v/' + pair + '"'))
  }
  assert(html('/').includes('Live Bitcoin &amp; Ethereum Transaction Visualizer'))
  assert(!html('/record').includes('Explore networks'))
})
