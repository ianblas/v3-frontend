import type { Chain } from '../features'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function opening(screen: HTMLElement) {
  const app = document.getElementById('app')!
  app.inert = true
  const help = screen.querySelector<HTMLElement>('.help')!
  const problem = () => {
    screen.querySelector('h2')!.textContent = 'Unable to load the street'
    screen.querySelector('.lanes')?.remove()
    help.hidden = false
  }
  const slow = window.setTimeout(() => {
    help.hidden = false
  }, 10000)
  let leaving = false
  let complete: () => void
  const finished = new Promise<void>((resolve) => {
    complete = resolve
  })
  function report(chain: Chain, label: string, state = '') {
    const row = screen.querySelector<HTMLElement>('[data-chain="' + chain + '"]')
    if (!row) return
    const span = row.querySelector('span')!
    if (span.textContent !== label) span.textContent = label
    row.dataset.state = state
  }
  async function reveal() {
    if (leaving) return finished
    leaving = true
    clearTimeout(slow)
    // Let Pixi submit its first populated frame and the browser decode visible
    // logos. Broken or slow third-party artwork must never keep a street hidden.
    await frame()
    const images = Array.from(app.querySelectorAll<HTMLImageElement>('.lab img[src]'))
    await Promise.race([
      Promise.allSettled([document.fonts.ready, ...images.map((img) => img.decode())]),
      wait(650),
    ])
    await frame()
    screen.classList.add('leaving')
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await wait(270)
    screen.remove()
    app.inert = false
    complete()
  }
  return {
    report,
    reveal,
    problem,
    finished,
    get active() {
      return screen.isConnected && !leaving
    },
  }
}

const screen = document.getElementById('boarding')
export const startup = screen ? opening(screen) : null
