import { boarding } from './boarding.mjs'
import { landing } from './landing.mjs'
import { defaultStreet, networks, origin, pages, siteMeta } from '../src/site/metadata.mjs'

const escape = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
// Keep street navigation usable even when WebGL or the app bundle cannot start.
function related(path) {
  if (path !== '/explorer' && !path?.startsWith('/v/')) return ''
  const current = path.slice(3).split('-')
  const links = Object.keys(pages)
    .filter((key) => key.startsWith('/v/'))
    .filter(
      (key) =>
        siteMeta(key).canonical === origin + key && siteMeta(path).canonical !== origin + key,
    )
    .filter(
      (key) =>
        path === '/explorer' ||
        !key.includes('-') ||
        key
          .slice(3)
          .split('-')
          .some((id) => current.includes(id)),
    )
    .map((key) => {
      const names = key
        .slice(3)
        .split('-')
        .map((id) => networks[id])
      const label = names.length === 1 ? names[0] + ' visualizer' : 'Compare ' + names.join(' and ')
      return `<a href="${key}">${label}</a>`
    })
  links.push(
    path === '/explorer'
      ? '<a href="/">TxStreet home</a>'
      : '<a href="/explorer">Blockchain explorer</a>',
  )
  return '<nav aria-label="Explore networks">' + links.join(' · ') + '</nav>'
}
export function render(template, path) {
  const meta = siteMeta(path)
  const home = landing(meta.path)
  const splash = boarding(meta.path)
  const title = escape(meta.title)
  const desc = escape(meta.description)
  const image = origin + '/site/street.jpg'
  const alt = escape(
    'A yellow TxStreet bus full of transaction characters driving past Ethereum and Bitcoin shops',
  )
  const schema =
    meta.index && meta.canonical === meta.url
      ? {
          '@context': 'https://schema.org',
          '@type':
            path === '/'
              ? 'WebSite'
              : ['/mods', '/versions', '/d/media'].includes(path)
                ? 'CollectionPage'
                : 'WebPage',
          name: path === '/' ? 'TxStreet' : meta.title,
          url: meta.url,
          description: meta.description,
          inLanguage: 'en',
          image,
          ...(path === '/'
            ? {}
            : { isPartOf: { '@type': 'WebSite', name: 'TxStreet', url: origin + '/' } }),
        }
      : null
  const head = `
    ${path === '/' ? '<link rel="preload" as="image" href="/site/boulevard.webp" fetchpriority="high">' : ''}
    <title>${title}</title>
    <meta name="description" content="${desc}">
    <meta name="robots" content="${meta.index ? 'index,follow,max-image-preview:large' : 'noindex,follow'}">
    ${meta.canonical ? `<link rel="canonical" href="${meta.canonical}">` : ''}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="TxStreet">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${desc}">
    ${meta.canonical ? `<meta property="og:url" content="${meta.canonical}">` : ''}
    <meta property="og:image" content="${image}">
    <meta property="og:image:alt" content="${alt}">
    <meta property="og:image:width" content="1672">
    <meta property="og:image:height" content="941">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:site" content="@txstreetCom">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${desc}">
    <meta name="twitter:image" content="${image}">
    <meta name="twitter:image:alt" content="${alt}">
    ${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>` : ''}
    ${splash ? '<link rel="stylesheet" href="/site/boarding.css">' : ''}
    ${home ? '<link href="/site/launcher.css" rel="stylesheet" id="launcher-style">' : ''}
  `
  const fallback = splash
    ? '<noscript><style>#boarding{display:none}body:has(#boarding){overflow:auto;color:white}#intro a{color:#7ee8db}</style></noscript>'
    : ''
  const intro = `<main id="intro" style="max-width:640px;margin:10vh auto;padding:20px;font:16px/1.6 system-ui"><h1>${title.split(' | ')[0]}</h1><p>${desc}</p>${related(meta.path)}${meta.missing ? '<a href="/">TxStreet home</a> · <a href="/v/eth-btc">Open visualizer</a>' : ''}<noscript>Enable JavaScript to explore the live data. <a href="/">TxStreet home</a></noscript></main>`
  return template
    .replace('</head>', head + '</head>')
    .replace(
      '<div id="app"></div>',
      () => `${fallback}${splash}<div id="app">${home || intro}</div>`,
    )
}

export function sitemap() {
  const urls = Object.keys(pages)
    .map(siteMeta)
    .filter((p) => p.index && p.url === p.canonical)
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((p) => '  <url><loc>' + p.url + '</loc></url>').join('\n')}
</urlset>\n`
}
export const robots =
  'User-agent: *\nAllow: /\nDisallow: /relay/\n' +
  (siteMeta('/').index ? 'Sitemap: ' + origin + '/sitemap.xml\n' : '')
export const redirects =
  [
    '/d/home / 301',
    '/creator/SPEC.md /AGENTS.md 301',
    '/creator/COMPATIBILITY.md /AGENTS.md 301',
    '/d/fork /mods?tab=create 301',
    '/v ' + defaultStreet + ' 302',
    ...Object.keys(pages)
      .filter((p) => p.startsWith('/v/'))
      .map((p) => p + ' ' + p + ' 200'),
    '/v/:street /record 200',
    ...['tx', 'block', 'address'].map((kind) => '/:chain/' + kind + '/* /record 200'),
  ].join('\n') + '\n'
