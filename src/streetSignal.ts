import type { Block } from './live'
import type { Chain } from './features'
import { fleet } from './fleet.mjs'

// Anchor the lamps to the curb. Keep the sign readable on both mirrored streets.
export function streetSignal(host: HTMLElement, chain: Chain, mirrored: boolean, open: () => void) {
  const button = document.createElement('button')
  button.className = 'streetSignal' + (mirrored ? ' mirrored' : '')
  button.hidden = true
  const sign = document.createElement('span')
  sign.className = 'blockNumber'
  const lamps = document.createElement('span')
  lamps.className = 'lamps'
  lamps.setAttribute('aria-hidden', 'true')
  for (const name of ['red', 'amber', 'green']) {
    const lens = document.createElement('span')
    lens.className = name
    lamps.appendChild(lens)
  }
  const plate = document.createElement('span')
  plate.className = 'signalPlate'
  const fee = document.createElement('span')
  fee.className = 'signalFee'
  plate.append(sign, fee)
  button.append(plate, lamps)
  button.onclick = open
  let previousFee: string | undefined
  host.appendChild(button)
  let last: Block | null = null
  let phase = -1
  let fallback = -Infinity
  return {
    move(x: number, y: number, scale: number) {
      const size = Math.max(0.76, Math.min(1.22, scale))
      button.style.left = x + 'px'
      button.style.transform = 'translateY(' + y + 'px) scale(' + size + ')'
    },
    update(
      block: Block | null,
      time: number,
      signal: number,
      live: boolean,
      available: boolean,
      estimate?: string,
    ) {
      if (block !== last || previousFee !== estimate || button.disabled !== !available) {
        previousFee = estimate
        button.disabled = !available
        button.hidden = !block
        if (block) {
          // Blocks-only streets have no departing fleet to provide a clock.
          if (last && block.height > last.height && !live) fallback = time
          const number = '#' + (block.height + 1).toLocaleString('en-US')
          sign.textContent = number
          fee.textContent = estimate ?? 'Fee —'
          const size = chain === 'eth' ? '21,000 gas' : '140 vB'
          button.title = [
            (available ? 'Open projected ' : 'Upcoming ') +
              chain.toUpperCase() +
              ' block ' +
              number,
            !['eth', 'btc', 'ltc'].includes(chain)
              ? 'Median rate ' + (estimate ?? 'unavailable')
              : 'Estimated transfer fee (' + size + ') ' + (estimate ?? 'unavailable'),
            available ? 'Inclusion is not guaranteed' : 'Projection unavailable',
          ].join(' · ')
          button.setAttribute('aria-label', button.title)
        }
        last = block
      }
      const next = live ? signal : time - fallback < 3.35 ? fleet(time - fallback).signal : 0
      if (phase !== next) {
        phase = next
        button.dataset.light = ['red', 'amber', 'green'][phase]
      }
    },
    destroy() {
      button.remove()
    },
  }
}
