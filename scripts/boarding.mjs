import { networks } from '../src/site/metadata.mjs'
// The splash is a sibling of the application so mounting Svelte never tears it down.
export function boarding(path) {
  if (!path?.startsWith('/v/')) return ''
  return `<div id="boarding"><div class="station">
    <img class="wordmark" src="/art/logo_darkmode.svg" width="170" height="40" alt="TxStreet">
    <div class="ride" aria-hidden="true">
      <svg viewBox="0 0 360 80" fill="none">
        <circle cx="248" cy="18" r="13" fill="#ffeaca"/>
        <path stroke="#93b5cd" stroke-width="2" stroke-linecap="round" d="M54 17h.1M99 30h.1M132 10h.1M215 9h.1M282 11h.1M313 32h.1"/>
        <path fill="#2a3854" d="M0 75 73 29 118 67 165 32 205 63 262 27 360 76V80H0Z"/>
        <path fill="#1b4950" d="M0 69 82 57 120 69 173 58 256 64 325 45 360 67V80H0"/>
        <path fill="#112f39" d="M40 80 59 41 78 80M66 80 88 30 110 80M104 80 120 49 136 80M235 80 252 47 269 80M253 80 280 24 307 80M291 80 312 38 333 80"/>
      </svg>
      <img src="/site/bus.svg" width="106" height="72" alt="">
    </div>
    <h2>Opening the street</h2>
    <div class="lanes" role="status" aria-live="polite">${path
      .slice(3)
      .split('-')
      .map(
        (id) =>
          `<div class="lane" data-chain="${id}"><img src="/art/${id}.png" width="22" height="22" alt="">${networks[id]}<span>Loading artwork…</span></div>`,
      )
      .join('')}</div>
    <div class="help" hidden><a href="${path}">Try again</a> or <a href="${path}?mods=off">start without mods</a>.</div>
    <a class="leave" href="/">Back to launcher</a>
  </div></div>`
}
