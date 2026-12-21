import { marketEdge } from '../src/streetLayout.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  confirmedHouseFilter,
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
        assert.ok(route.points.some((p) => p.x >= marketEdge && p.y === door.aisleY))
        assert.ok(
          route.points.every((p) => p.x < door.x + 7 || p.x >= marketEdge || p.y === door.aisleY),
        )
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

test('two and three bay blocks use the same roof projection', () => {
  for (const left of [-112, -221, -222, -387]) assert.equal(marketLayout(left).roofShift, 4)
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

test('neighboring shops stagger independently while the aisle stays level across redraws', () => {
  for (const chain of ['eth', 'btc', 'ltc']) {
    for (const left of [-112, -365]) {
      const layout = marketLayout(left, chain)
      const rebuilt = marketLayout(left, chain)
      for (let i = capacity - 1; i >= 0; i--) {
        const door = layout.door(i)
        assert.deepEqual(door, rebuilt.door(i))
        const inner = i - (i % layout.columns) + layout.columns - 1
        assert.ok(layout.depth(i, true) > layout.depth(inner) + 0.1)
        assert.ok(layout.depth(i, true) + 0.1 < layout.rowY(i) - 6)
        assert.equal(layout.depth(i, false), rebuilt.depth(i))
        assert.ok(layout.depth(i) < door.y)
        if (i) assert.ok(layout.depth(i) > layout.depth(i - 1) + 0.1)
        assert.ok(Math.abs(door.y - layout.rowY(i)) <= 6)
        if (i % layout.columns) {
          assert.equal(layout.rowY(i), layout.rowY(i - 1))
          const neighbor = layout.door(i - 1)
          assert.equal(door.aisleY, neighbor.aisleY)
          assert.ok(Math.abs(door.y - neighbor.y) >= 3)
        }
      }
    }
  }
})

import curated from '../relay/contracts.json' with { type: 'json' }
import { projectInfo, projectAddress, doorway } from '../src/venues.mjs'
import { directCounts } from '../src/market.mjs'
test('reviewed Ethereum destinations share one door, activity count and pin across confirmations', () => {
  const members = Object.keys(curated).filter((id) => curated[id].house === 'uniswap')
  assert.equal(members.length, 7)
  assert.ok(members.includes('0x7a250d5630b4cf539739df2c5dacb4c659f2488d'))
  assert.ok(members.includes('0x66a9893cc07d91d95644aedd05d03f95e1dba8af'))
  const rows = members.map((to, i) => ({ id: String(i), to: to.toUpperCase() }))
  const pool = { rows, ids: rows.map((r) => r.id) }
  const shops = projects(curated, pool, null, [members[3]])
  assert.equal(shops.filter((s) => s.id === 'uniswap').length, 1)
  const slot = marketIndex('eth', shops)
  for (const row of rows) {
    assert.equal(slot(row), 0)
    assert.equal(doorway('eth', row), doorway('eth', rows[0]))
    assert.equal(projectAddress(row.to), shops[0].address)
  }
  const confirmed = confirmedHouseFilter(slot)(0)
  assert.deepEqual(confirmed([...rows, { id: 'other' }]), new Set(pool.ids))
  assert.equal(directCounts(rows).get(shops[0].address), members.length)
  assert.equal(storefronts('eth', pool, null, shops, slot)[0].count, members.length)
  assert.equal(storefronts('eth', null, { rows }, shops, slot)[0].count, members.length)
  assert.equal(projectInfo('0x' + 'f'.repeat(40)), undefined)
  assert.equal(slot({}), -1)
})

test('replayed calls do not inflate panes and replacement snapshots retire the previous hash', () => {
  const to = '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45'
  const old = { id: 'old', to }
  const next = { id: 'next', to }
  for (const rows of [[old, old], [next]]) {
    const pool = { rows, ids: [rows[0].id] }
    const shops = projects(curated, pool, null, [])
    const slot = marketIndex('eth', shops)
    assert.equal(directCounts(rows).get(projectAddress(to)), 1)
    assert.equal(storefronts('eth', pool, null, shops, slot)[slot(old)].count, 1)
  }
})

test('ONDO has a reviewed door and a lookalike USDT has none', () => {
  const to = '0xfaba6f8e4a5e8ab82f62fe7c39859fa577269be3'
  assert.equal(projectInfo(to).id, 'ondo')
  assert.equal(projectInfo(to).site, 'https://docs.ondo.foundation/ondo-token')
  assert.ok(doorway('eth', { to }) >= 0)
  assert.equal(doorway('btc', { to }), -1)
  assert.equal(doorway('eth', { to: '0x2195095137dddd449d65b8fa39852f5b772c5c1e' }), -1)
})

test('neighboring signs meet without resizing shops or spanning the next row', () => {
  for (const left of [-112, -190, -222, -320]) {
    const layout = marketLayout(left)
    const unit = layout.width / layout.columns / 112
    const last = layout.door(layout.columns - 1)
    assert.ok(last.x + 48 * unit <= marketEdge)
    for (let i = 1; i < capacity; i++) {
      const a = layout.door(i - 1),
        b = layout.door(i)
      if (i % layout.columns) {
        assert.equal(a.aisleY, b.aisleY)
        assert.ok(Math.abs(a.x + 45 * unit - (b.x - 54 * unit)) < 1e-8)
      } else {
        assert.equal(b.x, layout.door(0).x)
        assert.ok(b.y > a.aisleY)
      }
    }
  }
})

test('the outside wall continues past the pane but its logo remains visible', () => {
  for (const left of [-112, -180, -222, -224, -320, -387]) {
    const layout = marketLayout(left)
    const unit = layout.width / layout.columns / 112
    const first = layout.door(0).x - left
    const wall = first - 54 * unit
    assert.ok(wall < -2 && wall > -4)
    for (const logo of [40, 31]) assert.ok(first - logo * unit >= 10.5)
  }
})

test('confirmed house hover follows actual block membership, caches frames and clears on leave', () => {
  const slot = marketIndex('btc', [])
  const filter = confirmedHouseFilter(slot)
  const rows = [
    { id: 'a', activity: 'taproot' },
    { id: 'b', activity: 'op-return' },
  ]
  const select = filter(slot(rows[0]))
  assert.deepEqual(select(rows), new Set(['a']))
  assert.equal(filter(slot(rows[0]))(rows), select(rows))
  assert.deepEqual(select([rows[1]]), new Set())
  assert.deepEqual(filter(slot(rows[1]))(rows), new Set(['b']))
  assert.equal(filter(-1), undefined)
})

import { lightOffset } from '../src/streetLayout.mjs'
test('the cast shadow remains screen-right after the lane transform', () => {
  for (const mirrored of [false, true])
    for (const offset of [3, 5]) {
      assert.equal(lightOffset(mirrored, offset) * (mirrored ? -1 : 1), offset)
    }
})
