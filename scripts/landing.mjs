import { forks, inspired } from '../src/site/projects.mjs'
import { readFileSync } from 'node:fs'
import { defaultStreet, networks } from '../src/site/metadata.mjs'
const media = JSON.parse(readFileSync(new URL('../src/site/media.json', import.meta.url), 'utf8'))

const icon = (path) =>
  `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${path}"/></svg>`
const arrow = icon('M3 12h17m-7-7 7 7-7 7')
const external = icon('M5 19 19 5M6 5h13v13')
const puzzle = icon('M4 5h5a3 3 0 1 1 6 0h4v5a3 3 0 1 1 0 6v4h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6z')
const swap = icon('M3 8h17l-5-5M21 16H4l5 5')
const logo =
  '<a href="/" class="brand tx-brand"><img width="154" height="36" src="/art/logo_darkmode.svg" alt="TxStreet"></a>'
const links = [
  ['/', 'Visualizer'],
  ['/explorer', 'Explorer'],
  ['/mods', 'Mods'],
  ['/mods?tab=create', puzzle + 'Create a mod'],
]
const passengers = (ids) =>
  '<span class="cast" aria-hidden="true">' +
  ids.map((n) => `<img src="/site/pass${n}.png" width="60" height="60" alt="">`).join('') +
  '</span>'
const coin = (id) =>
  id
    ? `<img width="31" height="31" src="${id === 'xmr' ? '/site/xmr.svg' : '/art/' + id + '.png'}" alt="">${networks[id]}`
    : icon('M4 4h16v16H4z') + 'Single street'

function selector(side, selected) {
  const options = Object.keys(networks).concat(side ? [''] : [])
  return `<div class="pick">
    <button class="select" type="button" aria-expanded="false" aria-controls="list${side}" aria-label="${side ? 'Right' : 'Left'} street, ${networks[selected]}">
      <span>${coin(selected)}</span>${icon('m6 9 6 6 6-6')}
    </button>
    <div id="list${side}" class="choices" hidden>${options.map((id) => `<button type="button" data-id="${id}" aria-pressed="${id === selected}"><span>${coin(id)}</span>${icon('m4 12 5 5 11-11')}</button>`).join('')}</div>
  </div>`
}

const intro = `<section class="hero" aria-labelledby="headline">
  <div class="sky" aria-hidden="true">
    <svg viewBox="0 0 240 64"><path d="M0 61Q3 48 28 48Q34 25 69 30C83 -9 151 -8 162 29Q196 19 209 49Q234 49 240 61Z"/></svg>
    <svg viewBox="0 0 220 60"><path d="M0 57Q4 43 39 43Q51 20 84 32C97 -8 157 -10 169 33Q192 29 199 48Q216 48 220 57Z"/></svg>
    <svg viewBox="0 0 240 64"><path d="M0 61Q6 48 30 48C36 6 92 3 106 29Q144 1 168 40Q193 31 208 51Q234 50 240 61Z"/></svg>
    <svg viewBox="0 0 220 60"><path d="M0 57Q8 39 43 41C58 7 108 9 120 34Q162 15 177 46Q210 42 220 57Z"/></svg>
  </div>
  <div class="scene" aria-hidden="true">
    <noscript><img src="/site/boulevard.webp" width="1585" height="880" alt=""></noscript>
    <canvas hidden></canvas>
  </div>
  <div class="pitch">
    <h1 id="headline">The blockchain<br>in motion.</h1>
    <p>Every person is a <strong>transaction.</strong> Every bus is a <strong>block.</strong></p>
    <div class="controls" role="group" aria-label="Launch the visualizer">
      ${selector(0, 'eth')}<button type="button" class="swap" aria-label="Swap streets" title="Swap streets">${swap}</button>${selector(1, 'btc')}
      <a class="launch" href="${defaultStreet}" aria-label="Launch visualizer"><span>Launch<span class="long-label"> visualizer</span></span> ${arrow}</a>
    </div>
  </div>
</section>
<section class="wrap guide">
  <h2>How the street works</h2>
  <p>Watch <a href="/v/btc">Bitcoin</a>, <a href="/v/eth">Ethereum</a>, <a href="/v/ltc">Litecoin</a>, <a href="/v/bch">Bitcoin Cash</a> and <a href="/v/xmr">Monero</a> transactions in real time.</p>
  <div class="stops">
    <div><div class="drawing">${passengers([2])}</div><h3>Transactions</h3><p>A transaction’s ID gives it its look. Select a character to see the fee and value, then follow it to confirmation.</p></div>
    <div><div class="drawing">${passengers([1, 7, 5])}</div><h3>The mempool</h3><p>The crowd is waiting for space in a block. A higher fee can move a transaction closer to the front.</p></div>
    <div><div class="drawing"><img src="/site/bus.svg" alt="" width="92" height="64"></div><h3>Blocks</h3><p>Select a bus to see its transaction map. The lineup is a prediction until the network confirms the block.</p></div>
  </div>
</section>
<section class="wrap build">
  <div><h2>Make the street yours</h2><p>Add a stat, change the scenery or build a whole new street. Describe your idea and get a prompt for your coding agent.</p><a href="/mods">Explore mods ${arrow}</a><a href="/mods?tab=create">Create a mod ${arrow}</a></div>
  <a class="guests" href="/mods" aria-label="Explore street mods">${passengers([9, 8])}</a>
</section>
<section class="wrap help" aria-labelledby="help-title">
  <h2 id="help-title">Street guide</h2>
  <div>
    <details><summary>How do I find my transaction?</summary>
      <p>Paste the transaction ID into the search bar in the visualizer or <a href="/explorer">open the explorer</a>. Select Follow in the visualizer to keep it on the taskbar after you close its window.</p>
    </details>
    <details><summary>Why is a pending transaction missing?</summary>
      <p>Each node sees a different set of pending transactions. TxStreet also limits the crowd on screen so the street stays responsive. Search by ID to check a transaction directly. Its place on a bus is an estimate.</p>
    </details>
    <details><summary>What stays in my browser?</summary>
      <p>This browser saves preferences, followed transactions and installed mods separately for each site. Looking up a record can send its public address or transaction ID to a data provider. Never enter a seed phrase or private key.</p>
    </details>
    <details><summary>How do I recover from a broken mod?</summary>
      <p>Open <a href="/mods?mods=off">Mods with extensions paused</a>, then disable or remove the mod under Installed. Approved code can access site data and make network requests. Only enable code you trust.</p>
    </details>
  </div>
</section>`

function archive() {
  return `<section class="wrap article"><div class="kicker">Media archive</div><h1>TxStreet in the media</h1>
    <p>Articles, videos and community posts from the early bus station onward.</p>
    <ol>${media.map(([title, host, url]) => `<li><a href="${url}"><small>${host}</small>${title} ${external}</a></li>`).join('')}</ol></section>`
}

function versions() {
  return `<section class="wrap article directory">
    <div class="kicker">Community</div>
    <h1>Other versions</h1>
    <p>These teams took the open-source TxStreet code in new directions. Thanks to each of them for building new streets and keeping the idea alive.</p>
    <div class="versions">${forks
      .map(
        (project) => `<a class="project" href="${project.url}" rel="external">
      ${passengers([project.character])}
      <div><h2>${project.name}${project.rebuilding ? '<span>Rebuilding</span>' : ''}</h2>
        ${project.features ? `<p>${project.features}</p>` : ''}
        <div class="networks">${project.chains.map((chain) => `<span>${chain}</span>`).join('')}</div>
      </div>${external}
    </a>`,
      )
      .join('')}</div>
    <h2>Inspired by TxStreet</h2>
    <p>These independent projects share the idea of visualizing transactions and use their own code.</p>
    ${inspired
      .map(
        (project) => `<div class="independent"><strong>${project.name}</strong>
      ${project.site ? `<a href="${project.site}">Visit ${external}</a>` : ''}
      <a href="${project.source}">GitHub ${external}</a></div>`,
      )
      .join('')}
  </section>`
}

export function landing(path) {
  const content =
    path === '/' ? intro : path === '/d/media' ? archive() : path === '/versions' ? versions() : ''
  if (!content) return ''
  return `<div id="launcher" class="${path === '/' ? 'home' : 'directory-page'}">
    <header><div class="wrap">${path === '/' ? logo.replace('logo_darkmode', 'logo_explorer') : logo}
      <nav id="launch-nav" aria-label="Main">${links.map(([href, label]) => `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <button class="menu" aria-controls="launch-nav" aria-label="Menu" aria-expanded="false">${icon('M3 6h18M3 12h18M3 18h18')}</button>
    </div></header>
    <main>${content}</main>
    <footer class="wrap">${logo}<div><a href="/d/media">Media</a><a href="/versions">Other versions</a><a href="https://x.com/txstreetCom">X ${external}</a></div></footer>
    </div>`
}
