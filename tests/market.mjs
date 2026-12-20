import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  marketIndex,
  marketLayout,
  overMarket,
  projects,
  capacity,
  projectType,
} from '../src/market.mjs'
import { logoFor } from '../src/projectLogos.mjs'
import { storefronts } from '../src/boulevardData.mjs'
import { gasBuses } from '../src/projections.mjs'
import { priority, pace, transactionScale } from '../src/encoding.mjs'
import { seat } from '../src/boarding.mjs'
import { fromMarket, walking } from '../src/crowd.mjs'
test('active destinations, including NFT contracts with the same name, get distinct stable doors', () => {
  const ids = Array.from({ length: 300 }, (_, n) => '0x' + n.toString(16).padStart(40, '0'))
  const registry = Object.fromEntries(ids.map((id) => [id, { name: 'Same', category: 'ERC-721' }]))
  const pool = { ids, rows: ids.map((to) => ({ to })) }
  const shops = projects(registry, pool, null, [ids[250]])
  assert.equal(shops.length, capacity)
  assert.equal(shops[0].address, ids[250])
  assert.ok(shops.every((s) => s.nft))
  const slot = marketIndex('eth', shops)
  assert.equal(slot({ to: ids[250] }), 0)
  assert.equal(slot({ to: ids[299] }), -1)
  assert.equal(storefronts('eth', pool, null, shops, slot)[0].count, 1)
  const next = projects(registry, pool, null, [ids[299]], shops)
  assert.equal(next.length, capacity)
  assert.ok(next.some((s) => s.address === ids[299]))
  for (const s of next)
    if (shops.some((v) => v.address === s.address))
      assert.equal(marketIndex('eth', next)({ to: s.address }), slot({ to: s.address }))
  assert.equal(projectType({ category: 'ERC-1155' }), 'NFTs')
  assert.equal(projectType({ category: 'router' }), 'Contracts')
  assert.equal(projectType({ category: 'ERC-20-like' }), 'Tokens')
})
test('market doors open into a shared aisle across narrow and wide streets', () => {
  for (const left of [-112, -191, -253, -387]) {
    const layout = marketLayout(left)
    assert.ok(layout.edge >= left)
    assert.ok(layout.edge + layout.width <= 131)
    assert.equal(layout.columns, left <= -222 ? 3 : 2)
    for (let i = 0; i < 18; i++) {
      const door = layout.door(i),
        path = fromMarket(door, { x: 370, y: 185 }, i, true)
      for (const route of [path, fromMarket(door, { x: 220, y: 1000 }, i, false)]) {
        const turn = route.points.find((p) => p.x >= door.x + 7)
        assert.equal(turn.y, door.aisleY)
        assert.ok(route.points.some((p) => p.x >= 130 && p.y === door.aisleY))
        assert.ok(route.points.every((p) => p.x < door.x + 7 || p.x >= 130 || p.y === door.aisleY))
      }
      assert.equal(walking(path, 0, i, true).alpha, 0)
      assert.ok(Math.abs(walking(path, 1, i, true).x - 370) < 1e-8)
    }
  }
})
test('logos prefer packaged icons and use allowlisted HTTPS sources', () => {
  const good = 'https://assets.coingecko.com/a.png'
  assert.equal(logoFor({ logoURI: good }), good)
  assert.equal(logoFor({ house: 'usdc', logoURI: good }), '/art/usdc.png')
  for (const logoURI of [
    'https://other.example/a.png',
    'data:,a',
    'http://assets.coingecko.com/a.png',
    'https://assets.coingecko.com@other.example/a.png',
  ])
    assert.equal(logoFor({ logoURI }), '')
})
test('gas packing re-ranks competing senders after each nonce, independently of caps', () => {
  const row = (from, nonce, priority) => ({
    id: from + nonce,
    from,
    nonce,
    priority,
    cap: 90,
    fee: 90,
    gas: 21000,
  })
  const a = row('a', 0, 9),
    b = row('a', 1, 1),
    c = row('b', 0, 6)
  const buses = gasBuses([b, a, c], { limit: 63000, used: 31500, baseFee: 10, rows: [] })
  assert.deepEqual(buses[0].ids, ['a0', 'b0', 'a1'])
  assert.equal(priority({ ...c, cap: 11 }, 10), 1)
  assert.ok(pace(a, 10) > pace(c, 10) && pace(c, 10) > pace(b, 10))
  assert.ok(pace({ fee: 15 }) > pace({ fee: 2 }))
})
test('walking and seated scale use resource demand and keep hash variation out of size', () => {
  for (const [small, big] of [
    [{ gas: 21000 }, { gas: 900000 }],
    [{ vsize: 112 }, { vsize: 2800 }],
  ]) {
    assert.ok(transactionScale(big) > transactionScale(small))
    assert.ok(seat(3, 400, big, 1).diameter > seat(3, 400, small, 1).diameter)
    assert.equal(seat(3, 400, big, 1).diameter, seat(308, 400, big, 1).diameter)
    assert.ok(seat(3, 400, big, 1).y < seat(3, 400, small, 399).y)
  }
  assert.equal(transactionScale({ used: 21000, gas: 900000 }), transactionScale({ gas: 21000 }))
})

test('storefront perspective tapers toward the street on every row', () => {
  for (const left of [-112, -221, -222, -387]) {
    const layout = marketLayout(left)
    const expected = layout.columns === 2 ? [6, 2] : [6, 4, 2]
    for (let i = 0; i < capacity; i++)
      assert.equal(layout.roofShift(i), expected[i % expected.length])
  }
})

test('market hover covers the entire strip and aisles, excluding pavement and gardens below', () => {
  for (const left of [-112, -365]) {
    const layout = marketLayout(left)
    const view = { left, scale: 1.5, top: 60 }
    const hit = (x, y, camera = 0) =>
      overMarket(layout, 6, view, camera, (x - left) * view.scale, (y - view.top) * view.scale)
    const x = layout.edge + layout.width / 2
    assert.ok(hit(x, 90))
    assert.ok(hit(x, layout.door(0).y + 16))
    assert.ok(hit(layout.door(0).x, 165))
    assert.ok(!hit(layout.edge + layout.width + 1, 165))
    assert.ok(!hit(layout.edge - 1, 165))
    assert.ok(!hit(x, 90, layout.height(6)))
    assert.ok(!overMarket(layout, 0, view, 0, 100, 50))
  }
})

test('market lots vary slightly without moving on redraw or shifting the paving', () => {
  for (const chain of ['eth', 'btc', 'ltc']) {
    for (const left of [-112, -365]) {
      const layout = marketLayout(left, chain)
      const rebuilt = marketLayout(left, chain)
      for (let i = capacity - 1; i >= 0; i--) {
        const door = layout.door(i)
        assert.deepEqual(door, rebuilt.door(i))
        assert.ok(Math.abs(door.y - layout.rowY(i)) <= 7)
        if (i % layout.columns) {
          assert.equal(layout.rowY(i), layout.rowY(i - 1))
          assert.ok(Math.abs(door.y - layout.door(i - 1).y) >= 4)
        }
      }
    }
  }
})
