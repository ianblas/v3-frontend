import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seating } from '../src/seating.mjs'
import { streetPaint, streetHex } from '../src/streetPaint.mjs'
import { boulevardView, previewScroll, storefronts } from '../src/boulevardData.mjs'
import { addresses } from '../src/venues.mjs'
import { marketLayout } from '../src/market.mjs'
import { BUS_X } from '../src/boarding.mjs'

test('Ethereum storefronts count direct recipients across the entire reconciled pool', () => {
  const rows = [
    { to: addresses[0].toUpperCase() },
    { to: addresses[0] },
    { to: addresses[2] },
    { to: '0xunknown' },
    {},
  ]
  const houses = storefronts('eth', { rows, ids: ['a', 'b', 'c', 'd', 'e'] })
  assert.deepEqual(
    houses.map((h) => h.count),
    [2, 0, 1, 0],
  )
  assert.deepEqual(houses[0], { count: 2, share: 0.4, unit: 'pending' })
  assert.equal(storefronts('eth', { rows: [], ids: [] })[0].count, 0)
  assert.equal(storefronts('eth', null)[0].count, null)
})

test('Bitcoin counts cover only the first bus, unknown activity differs from zero matches', () => {
  const ids = ['a', 'b', 'c', 'd']
  const rows = [{ id: 'a', activity: 'taproot' }, { id: 'b' }]
  const houses = storefronts('btc', { ids, rows })
  assert.deepEqual(houses[0], { count: 1, share: 0.5, unit: 'projection 1' })
  assert.equal(houses[1].count, 0)
  assert.deepEqual(storefronts('btc', { ids, rows: [] })[0], {
    count: null,
    share: 0,
    unit: 'No projection',
  })
  assert.equal(storefronts('btc', null)[0].unit, 'No pool data')
})

test('Litecoin Space reports the inventory size without claiming project attribution', () => {
  assert.deepEqual(storefronts('ltc', { ids: ['a', 'b'], rows: [] }), [
    { count: 2, share: 1, unit: 'in pool' },
  ])
})

test('only explicit rosters link a passenger to an estimated bus', () => {
  const busLookup = (buses) => seating({ ids: [], rows: [] }, buses).assignments
  const lookup = busLookup([{ ids: ['a', 'b'] }, { count: 4200 }, { ids: ['c'] }])
  assert.deepEqual(
    [...lookup],
    [
      ['a', 0],
      ['b', 0],
      ['c', 2],
    ],
  )
  assert.equal(lookup.get('d'), undefined)
  assert.equal(busLookup([{ count: 3 }]).size, 0)
})

test('a missing pool can show explicitly labeled confirmed counts without a forecast', () => {
  const head = { rows: [{ to: addresses[3] }, { activity: 'taproot' }] }
  assert.deepEqual(storefronts('eth', null, head)[3], { count: 1, share: 0.5, unit: 'last block' })
  assert.equal(storefronts('ltc', null, head)[0].count, 2)
  assert.equal(storefronts('btc', { ids: ['x'], rows: [] }, head)[0].unit, 'last block')
  assert.equal(storefronts('eth', { ids: [], rows: [] }, head)[3].count, 0)
})

test('Boulevard keeps the shop, queue and lane in view without a central plaza', () => {
  for (const [width, height, single] of [
    [320, 504, true],
    [393, 748, true],
    [405, 450, false],
    [840, 708, false],
    [1680, 900, true],
  ]) {
    const view = boulevardView(width, height, single)
    assert.ok(view.left <= -112 + 1e-6)
    assert.ok(view.right > BUS_X + 65)
    assert.ok(Math.abs((view.right - view.left) * view.scale - width) < 1e-6)
    assert.ok(view.top + height / view.scale >= 615)
    if (!single) assert.equal(view.right, 496)
  }
})

test('portrait preview preserves a visible position and brings distant transactions into view', () => {
  const view = { top: 60, scale: 1 }
  const scroll = (y, saved = 200) => previewScroll(saved, y, view, 600, 900)
  assert.equal(scroll(undefined), 200)
  assert.equal(scroll(500), 200)
  assert.equal(scroll(200), 44)
  assert.equal(scroll(1000), 436)
  assert.equal(scroll(1001), 437)
  assert.equal(scroll(90), 0)
  assert.equal(scroll(2100), 900)
  assert.equal(previewScroll(0, 1260, { top: 60, scale: 0.5 }, 1200, 900), 192)
})

test('cached storefront paint and vehicle paint use the same 85% saturation', () => {
  assert.equal(streetPaint(0x808080), 0x808080)
  assert.equal(streetHex('#001122'), '#02111f')
  for (const color of [0x8050d3, 0xf78b22, 0x347cd7, 0x008552]) {
    const toned = streetPaint(color)
    const chroma = (rgb) => {
      const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
      return Math.max(...channels) - Math.min(...channels)
    }
    assert.ok(Math.abs(chroma(toned) - 0.85 * chroma(color)) < 1)
    assert.equal(
      streetHex('#' + color.toString(16).padStart(6, '0')),
      '#' + toned.toString(16).padStart(6, '0'),
    )
  }
})

test('desktop shops fit three across with or without the taskbar, phones keep two', () => {
  for (const single of [true, false]) {
    for (const w of [576, 625, 720, 820, 1280]) {
      for (const h of [680, 728, 880]) {
        const view = boulevardView(w, h, single)
        const layout = marketLayout(view.left)
        assert.equal(layout.columns, 3)
        assert.ok(layout.edge >= view.left)
        assert.ok(layout.edge + layout.width <= 130)
      }
    }
  }
  assert.equal(marketLayout(boulevardView(390, 730, true).left).columns, 2)
})

import { shopLevel, shopReading } from '../src/boulevardData.mjs'
test('four shop lights compare shares across sample sizes and leave unattributed feeds blank', () => {
  for (const n of [1000, 10000]) {
    const levels = [0, 0.001, 0.01, 0.05, 0.15].map((share) =>
      shopLevel('eth', { share, count: n * share }),
    )
    assert.deepEqual(levels, [0, 1, 2, 3, 4])
  }
  assert.equal(shopLevel('ltc', { count: 42, share: 1 }), null)
  assert.equal(shopLevel('btc', { count: null, share: 0 }), null)
  assert.equal(
    shopReading('btc', { count: 1, share: 0.25 }, { rows: Array(4), ids: Array(1000) }),
    '25% · 1 of 4 · first projected block',
  )
  assert.equal(
    shopReading('eth', { count: 2, share: 0.00005 }, { ids: Array(40000) }),
    '<0.01% · 2 of 40,000 · observed pending pool',
  )
})
import { busiestShop } from '../src/boulevardData.mjs'
test('a unique four-pane leader earns the marquee, and ties and sparse data stay quiet', () => {
  const rank = (...rows) =>
    busiestShop(
      'eth',
      rows.map((count) => ({ count, share: count / 100 })),
    )
  assert.equal(rank(13, 2), -1)
  assert.equal(rank(17, 22, 20), 1)
  assert.equal(rank(21, 21), -1)
  assert.equal(busiestShop('eth', [{ count: 1, share: 1 }]), -1)
})
import { marqueeClock, marqueeLight } from '../src/boulevardData.mjs'
test('only a new leader sweeps the marquee and each bulb peaks once in order', () => {
  const clock = marqueeClock()
  assert.equal(clock('usdc', 10, true), 0)
  const peaks = []
  for (let i = 0; i < 11; i++) {
    const t = 10.45 + i * 0.064
    assert.ok(marqueeLight(clock('usdc', t, true), i) > 0.999)
    peaks.push(t)
  }
  assert.ok(peaks.at(-1) > peaks[0])
  for (const t of [12, 14, 30, 80]) {
    for (let k = 0; k < 11; k++) assert.equal(marqueeLight(clock('usdc', t, true), k), 0)
  }
  assert.equal(clock('uniswap', 81, true), 0)
  assert.equal(clock('uniswap', 81.5, false), Infinity)
  assert.equal(clock('uniswap', 81.6, true), Infinity)
})

import { shopSize, easeShopSize } from '../src/boulevardData.mjs'
test('house sizes follow pane activity and leave missing data at full size', () => {
  const sizes = [0, 0.005, 0.02, 0.06, 0.2].map((share) =>
    shopSize(shopLevel('eth', { count: share * 1000, share })),
  )
  assert.deepEqual(sizes, [0.84, 0.88, 0.93, 0.97, 1])
  assert.equal(shopSize(null), 1)
})
test('house resizing holds under inspection, honors reduced motion and settles', () => {
  assert.equal(easeShopSize(undefined, 0.93, 0, true, false), 0.93)
  assert.equal(easeShopSize(1, 0.84, 0.1, true, true), 1)
  assert.equal(easeShopSize(1, 0.84, 0.1, false, false), 0.84)
  let size = 0.84
  for (let i = 0; i < 100; i++) {
    const next = easeShopSize(size, 1, 1 / 60, true, false)
    assert.ok(next >= size && next <= 1)
    size = next
  }
  assert.equal(size, 1)
})
