import { exchanges, projectionExits, routeExchanges, followsHead } from './blockExchange.mjs'
import type { Tile } from './cabinTiles'
import { tileFlight } from './cabinMap.mjs'
import { approachX, queueEdge } from './streetLayout.mjs'
import { byPriority, pace, transactionScale } from './encoding.mjs'
import type { Pool } from './mempool'
import type { Block } from './live'
import {
  rearExit,
  exitPose,
  approachPose,
  incoming,
  type seating,
  type approachBus,
} from './seating.mjs'
import { POOL, route } from './motion.mjs'
import { boardingPlan, cabinPose, confirmationEntrances } from './boarding.mjs'
import {
  STOP,
  smooth,
  doorwayY,
  doorScale,
  boardFrom,
  PITCH as basePitch,
  extension,
} from './fleet.mjs'
import {
  identity,
  doorLead,
  doorDuration,
  fromMarket,
  pathBetween,
  sidewalk,
  overflowStop,
  overflowRange,
  walking,
  waiting,
  footsteps,
} from './crowd.mjs'
import type { Rider, Chain } from './features'

export type Traffic = {
  seats: ReturnType<typeof seating>
  pool: Pool
  inventory: Pool
  projections: Traffic['buses']
  block: Block
  buses: { count: number; load: number; ids?: string[]; base?: number; median?: number }[]
}
type TileLookup = (index: number, id: string) => Tile | undefined
type Point = { x: number; y: number }
type Walker = {
  rider: Rider
  seed: number
  slot: number
  destination: Point
  start: number
  duration: number
  path: ReturnType<typeof pathBetween>
  exit?: ReturnType<typeof rearExit>
  last?: Point & {
    aisleY?: number
    walked?: number
    alpha: number
    scale: number
    frame: number
    flip: boolean
    lift: number
    swing: number
    lean: number
    stretch: number
  }
}

// The two deterministic layouts are immutable across street switches.
const layouts = new Map<number, ReturnType<typeof sidewalk>>()
export function traffic(chain: Chain) {
  const extra = extension(chain),
    PITCH = basePitch + extra
  const seed = chain === 'eth' ? 257 : 647
  const stops = layouts.get(seed) ?? sidewalk(seed)
  layouts.set(seed, stops)
  let current: Traffic | undefined
  let people: Walker[] = []
  let overflow: Rider[] = []
  let firstOverflow = 0
  let slotCount = 0
  let trips: ReturnType<typeof approachBus>[] = []
  let arriving = new Set<string>()
  let arrivals = new Set<number>()
  let changing = new Map()
  // Bounded to one sidewalk. Never add past fees to the wire inventory.
  let displaced: Rider[] = []
  let releaseAt = Infinity
  let changingIds = new Set<string>()
  let movingIn = new Set<string>()
  let visibleArrivals = arriving
  let visibleBoarders = new Set<string>()
  function refreshMembers() {
    changingIds = new Set(changing.keys())
    arrivals = new Set(trips.map((t) => t.index))
    for (const m of changing.values()) if (m.to != null && m.to >= 0) arrivals.add(m.to)
    movingIn = new Set()
    releaseAt = Infinity
    for (const m of changing.values()) {
      if (m.to === -1) movingIn.add(m.id)
      releaseAt = Math.min(releaseAt, m.finish)
    }
    visibleArrivals = changing.size ? new Set([...arriving, ...changingIds]) : arriving
    visibleBoarders = movingIn.size ? new Set([...boarders, ...movingIn]) : boarders
  }
  let nextFinish = Infinity
  function setTrips(next: typeof trips) {
    trips = next
    arriving = new Set(trips.map((t) => t.rider.id))
    arrivals = new Set(trips.map((t) => t.index))
    for (const m of changing.values()) if (m.to != null && m.to >= 0) arrivals.add(m.to)
    nextFinish = Math.min(...trips.map((t) => t.finish + 0.22))
    visibleArrivals = changing.size ? new Set([...arriving, ...changingIds]) : arriving
  }
  let boarding: {
    walker: Pick<Walker, 'rider' | 'seed' | 'last'>
    plan: ReturnType<typeof boardingPlan>
    delay: number
    atConfirmation?: boolean
  }[] = []
  let boarders = new Set<string>()
  let departure = -10,
    hold = 0
  // A departing transaction is no longer in the new roster. Remember its
  // last painted rectangle only for the lifetime of this particular exit.
  const origins = new WeakMap<ReturnType<typeof rearExit>, Tile>()
  function remember(
    exit: ReturnType<typeof rearExit> | undefined,
    id: string,
    lookup?: TileLookup,
  ) {
    if (!lookup || !exit || origins.has(exit)) return
    const tile = lookup(exit.index, id)
    if (tile) origins.set(exit, tile)
  }
  function flight(i: number, time: number, lookup: TileLookup) {
    if (i >= 3 * POOL) return
    if (i >= POOL && i < 2 * POOL) {
      const { walker, plan, delay } = boarding[i - POOL]
      const elapsed = time - departure - delay - plan.enter
      const tile = lookup(-1, walker.rider.id)
      if (tile && elapsed >= 0)
        return { index: -1, ...tileFlight(tile, elapsed / plan.duration, false) }
      return
    }
    const trip = i >= 2 * POOL ? trips[i - 2 * POOL] : undefined
    const exit = trip?.exit ?? (i < POOL ? people[i]?.exit : undefined)
    if (exit && time < exit.at) {
      const tile = origins.get(exit)
      if (tile)
        return {
          index: exit.index,
          ...tileFlight(tile, (time - exit.start) / exit.duration, true, exit.extra),
        }
    }
    if (!trip || time < trip.start + trip.duration) return
    const tile = lookup(trip.index, trip.rider.id)
    if (tile)
      return {
        index: trip.index,
        ...tileFlight(tile, (time - trip.start - trip.duration) / trip.plan.duration, false),
      }
  }
  let savedWatch = ''
  function update(
    next: Traffic | undefined,
    time: number,
    height: number,
    watch: string[],
    originFor: (row: Rider) => Point | undefined,
    locate?: string,
    preview = '',
    lookup?: TileLookup,
    motion = true,
  ) {
    if (!next?.seats.outside || next.seats.assignments.has(preview)) preview = ''
    const key = watch.join() + '|' + (locate ?? '') + '|' + preview
    const changed = savedWatch !== key
    savedWatch = key
    if (lookup && boarders.size && time > departure) {
      let remaining = boarders
      for (const { walker, plan, delay } of boarding) {
        if (time - departure < delay + plan.enter + plan.duration || !boarders.has(walker.rider.id))
          continue
        if (remaining === boarders) remaining = new Set(boarders)
        remaining.delete(walker.rider.id)
      }
      if (remaining !== boarders) {
        boarders = remaining
        visibleBoarders = movingIn.size ? new Set([...boarders, ...movingIn]) : boarders
      }
    }
    if (changing.size && (!motion || time >= releaseAt)) {
      for (const [id, m] of changing) if (!motion || time >= m.finish) changing.delete(id)
      refreshMembers()
    }
    if (!motion && trips.length) setTrips([])
    if (time >= nextFinish) setTrips(trips.filter((t) => t.finish > time))
    if (current === next && !changed) return
    if (!next) {
      setTrips([])
      people = []
      overflow = []
      boarding = []
      boarders = new Set()
      displaced = []
      changing.clear()
      refreshMembers()
      current = undefined
      departure = -10
      hold = 0
      return
    }
    if (current && current.pool.source !== next.pool.source) {
      displaced = []
      changing.clear()
      boarding = []
      boarders = new Set()
      refreshMembers()
    }
    if (current && current.block.id !== next.block.id) {
      displaced = []
      changing = motion ? exchanges(current, next, trips, time, lookup, watch) : new Map()
      // Every previous trip is now owned by the new block or the exchange.
      setTrips([])
      const advance = motion && followsHead(current, next)
      departure = advance ? time : -Infinity
      const included = new Map(advance ? next.block.rows.map((t, i) => [t.id, i]) : [])
      boarding = people
        .filter(
          (p) =>
            p.last && p.last.alpha > 0.25 && p.last.y < height + 16 && included.has(p.rider.id),
        )
        .map((walker) => ({
          walker,
          delay: 0,
          plan: boardingPlan(
            walker.last!,
            walker.seed,
            next.block.rows.length,
            next.block.rows[included.get(walker.rider.id)!],
            included.get(walker.rider.id),
            next.block.baseFee,
          ),
        }))
      if (advance && chain === 'eth')
        boarding.push(
          ...confirmationEntrances(
            next.block,
            current.inventory.ids,
            watch,
            POOL - boarding.length,
            originFor,
          ),
        )
      if (lookup) for (const { plan } of boarding) plan.duration = Math.max(plan.duration, 0.64)
      boarders = new Set(boarding.map(({ walker }) => walker.rider.id))
      hold = Math.max(0, ...boarding.map(({ plan, delay }) => delay + plan.enter))
      refreshMembers()
    }
    if ((chain === 'btc' || chain === 'bch') && motion && current !== next) {
      const moves = projectionExits(current, next, trips, time, lookup, watch, changing)
      if (moves !== changing) {
        changing = moves
        refreshMembers()
      }
    }
    const pool = next.pool
    if (changed || next !== current) {
      const previous = new Map(people.map((p) => [p.rider.id, p]))
      const included = new Set(next.block.rows.map((t) => t.id))
      const { assignments, waiting: unassigned, estimated, outside } = next.seats
      if (motion && current !== next)
        setTrips(
          incoming(current, next, trips, previous, time, height, chain, POOL, originFor, changing),
        )
      for (const t of trips) {
        remember(t.exit, t.rider.id, lookup)
        if (lookup && t.plan.duration < 0.64) {
          t.plan.duration = 0.64
          t.finish = t.start + t.duration + t.plan.duration
        }
      }
      const nextPeople: Walker[] = []
      const base =
        chain === 'eth'
          ? (next.buses[0]?.base ?? pool.nextBaseFee ?? next.block.baseFee ?? 0)
          : undefined
      // Pins can reserve visibility. All visible rows still compete on fees.
      const visible: Rider[] = []
      const placed = new Set<string>()
      function include(r: Rider) {
        if (
          visible.length >= Math.min(outside, POOL) ||
          assignments.has(r.id) ||
          included.has(r.id) ||
          placed.has(r.id)
        )
          return
        visible.push(r)
        placed.add(r.id)
      }
      if (pool.detailed && displaced.length) displaced = []
      if (chain === 'btc' && current !== next && !pool.detailed) {
        // Keep the most recent displaced passengers visible after leaving.
        // Compatibility for older feeds which stop sending unseated rows.
        const known = new Map<string, Rider>()
        if (outside && next.buses[0]?.ids) {
          for (const m of changing.values()) if (m.rank == null) known.set(m.id, m.rider)
          for (const r of displaced) known.set(r.id, r)
        }
        displaced = []
        if (known.size) {
          for (const id of pool.ids) {
            const row = known.get(id)
            if (row && !assignments.has(id) && !included.has(id)) displaced.push(row)
          }
          displaced.sort(byPriority(undefined))
          displaced.length = Math.min(displaced.length, POOL, outside)
        }
      }
      if (watch.length && outside) {
        const followed = new Set(watch)
        // Directly pinned IDs outrank high-volume address matches.
        const byId = new Map<string, Rider>(unassigned.map((r: Rider) => [r.id, r]))
        for (const r of displaced) if (!byId.has(r.id)) byId.set(r.id, r)
        const missing = new Set(watch.filter((id) => id.length !== 42 && !byId.has(id)))
        if (chain !== 'eth' && missing.size)
          for (const id of pool.ids) {
            if (missing.delete(id)) byId.set(id, { id, size: 3, fee: 0 })
            if (!missing.size) break
          }
        for (const id of locate ? [locate, ...watch] : watch) {
          const row = byId.get(id)
          if (row) include(row)
        }
        for (const r of next.seats.rows.values())
          if (followed.has(r.id) || followed.has(r.from || '') || followed.has(r.to || ''))
            include(r)
      }
      for (const row of unassigned) {
        if (visible.length === POOL) break
        include(row)
      }
      for (const row of displaced) include(row)
      // A count-only projection cannot establish membership. Draw real
      // pending IDs outside the known roster and leave their slot unknown.
      if (chain !== 'eth' && visible.length < Math.min(outside, POOL)) {
        for (const id of pool.ids) {
          if (!assignments.has(id)) include({ id, size: 3, fee: 0 })
          if (visible.length >= Math.min(outside, POOL)) break
        }
      }
      // Temporarily reserve the final draw slot for a known pending ID
      // beyond the sidewalk cap. Never infer a seat from aggregate counts.
      if (
        preview &&
        outside &&
        !placed.has(preview) &&
        !assignments.has(preview) &&
        !included.has(preview)
      ) {
        const row =
          next.seats.rows.get(preview) ??
          (chain !== 'eth' && pool.ids.includes(preview)
            ? { id: preview, size: 3, fee: 0 }
            : undefined)
        if (row) {
          if (visible.length >= Math.min(outside, POOL)) placed.delete(visible.pop()!.id)
          include(row)
        }
      }
      overflow =
        chain === 'eth' && outside > POOL ? unassigned.filter((r: Rider) => !placed.has(r.id)) : []
      const exitOrder = new Map<number, number>()
      if (!estimated) visible.sort(byPriority(base, pool.policy))
      for (const [slot, rider] of visible.entries()) {
        const id = rider.id,
          old = previous.get(id)
        if (old && old.slot === slot) {
          old.rider = rider
          nextPeople.push(old)
          continue
        }
        const destination = stops[slot]!
        const seed = old?.seed ?? identity(id)
        const info = route(seed % 10007, rider, true, chain)
        const oldBus = current?.seats.assignments.get(id)
        const order = oldBus == null ? 0 : (exitOrder.get(oldBus) ?? 0)
        const exit =
          oldBus != null &&
          !changing.has(id) &&
          current &&
          next.block.id === current.block.id &&
          current.pool.source === next.pool.source
            ? rearExit(current, rider, oldBus, time, order)
            : undefined
        remember(exit, id, lookup)
        if (exit) exitOrder.set(exit.index, order + 1)
        const door = originFor(rider)
        const house = !!door && !old?.last && oldBus == null
        const origin =
          exit?.origin ??
          old?.last ??
          (oldBus != null
            ? { x: queueEdge, y: 185 + oldBus * PITCH }
            : house
              ? door
              : { x: approachX(info.beat), y: Math.max(height + 38, destination.y + 98) })
        const path =
          house || old?.last?.aisleY != null
            ? fromMarket(origin, destination, seed, false)
            : pathBetween(origin, destination, seed)
        const speed = pace(rider, base)
        const duration = Math.max(0.18, path.length / (110 + 158 * speed))
        const delay = old?.last ? 0 : 0.45 * (1 - speed)
        // Open on a populated street. Keep a few riders walking in from
        // the bottom instead of dropping an entire snapshot on screen.
        const start =
          id === preview && !old
            ? time - duration
            : current
              ? time + delay + (house ? doorLead : 0)
              : time - duration * (0.6 + (seed % 157) / 100)
        nextPeople.push({
          rider,
          seed,
          slot,
          destination,
          path,
          duration,
          start: exit?.at ?? start,
          exit,
          last: old?.last,
        })
      }
      people = nextPeople
      if (changing.size) {
        const queue = new Map<string, Point>()
        for (const p of people)
          if (changing.has(p.rider.id)) {
            queue.set(p.rider.id, p.destination)
            p.start = time - p.duration
          }
        overflow.forEach((r, i) => {
          if (changing.has(r.id)) queue.set(r.id, overflowStop(stops, i))
        })
        const until = routeExchanges(changing, next, queue)
        if (until > 0) hold = Math.max(hold, until - departure)
        refreshMembers()
      }
    }
    current = next
  }
  function position(
    i: number,
    time: number,
    motion: boolean,
    busY: number | undefined,
    vehicles: Map<number, number>,
    exit: (rider: Rider, age: number) => void,
  ) {
    if (i >= POOL * 3) {
      const index = firstOverflow + i - POOL * 3
      const rider = overflow[index]
      if (!rider || changing.has(rider.id)) return null
      const seed = identity(rider.id)
      return { rider, seed, xy: waiting(overflowStop(stops, index), time, seed, motion, false) }
    }
    if (i >= POOL * 2) {
      const t = trips[i - POOL * 2]
      if (!t) return null
      const y = vehicles.get(t.index) ?? STOP + t.index * PITCH
      if (motion && t.path.fromHouse && time - t.start < doorDuration) exit(t.rider, time - t.start)
      if (time < t.start && !t.exit) return null
      return {
        rider: t.rider as Rider,
        seed: t.seed,
        xy: approachPose(t, time, y, motion, t.exit ? vehicles.get(t.exit.index) : undefined),
      }
    }
    if (i >= POOL) {
      const trip = boarding[i - POOL]
      if (busY === undefined || !trip?.walker.last || !boarders.has(trip.walker.rider.id))
        return null
      const { walker: p, plan } = trip
      const elapsed = time - departure - trip.delay
      if (motion && trip.atConfirmation && plan.marketPath && elapsed < doorDuration)
        exit(p.rider, elapsed)
      if (elapsed < 0) return null
      if (elapsed >= plan.enter) {
        return {
          rider: p.rider,
          seed: p.seed,
          xy: cabinPose(plan, elapsed - plan.enter, busY, 34 * transactionScale(p.rider), motion),
        }
      }
      if (plan.marketPath) {
        const xy = walking(plan.marketPath, elapsed / plan.enter, p.seed, motion)
        xy.y = doorwayY(xy.x, xy.y, STOP + 64)
        xy.scale *= doorScale(34 * transactionScale(p.rider), xy.x)
        return { rider: p.rider, seed: p.seed, xy }
      }
      const xy = boardFrom(
        trip.walker.last.x,
        trip.walker.last.y,
        elapsed,
        p.seed,
        plan.speed,
        34 * transactionScale(p.rider),
      )
      const gait = footsteps(xy.dx, xy.dy, xy.distance, p.seed, motion)
      const alpha = trip.atConfirmation ? smooth(elapsed / 0.16) : 1
      return {
        rider: p.rider,
        seed: p.seed,
        xy:
          xy.distance === 0
            ? { ...trip.walker.last, alpha: trip.walker.last.alpha * alpha }
            : {
                ...xy,
                ...gait,
                alpha,
                scale:
                  xy.scale *
                  (trip.walker.last.scale +
                    (1 - trip.walker.last.scale) * Math.min(1, xy.distance / 30)),
              },
      }
    }
    const p = people[i]
    if (!p || changing.has(p.rider.id)) return null
    const age = time - p.start
    if (motion && p.path.fromHouse && age < doorDuration) exit(p.rider, age)
    if (age < 0 && p.exit)
      return {
        rider: p.rider,
        seed: p.seed,
        xy: exitPose(
          p.exit,
          time,
          vehicles.get(p.exit.index) ?? STOP + p.exit.index * PITCH,
          p.seed,
          motion,
        ),
      }
    if (age < 0) return p.last ? { rider: p.rider, seed: p.seed, xy: p.last } : null
    const xy =
      age < p.duration
        ? walking(p.path, age / p.duration, p.seed, motion)
        : waiting(p.destination, age - p.duration, p.seed, motion, time - departure < hold + 1)
    if (p.exit && age < p.duration) {
      xy.y = doorwayY(xy.x, xy.y, p.exit.origin.y)
      xy.scale *= doorScale(34 * transactionScale(p.rider), xy.x)
    }
    p.last = xy
    return { rider: p.rider, seed: p.seed, xy }
  }
  return {
    update,
    flight,
    position,
    atConfirmation: (slot: number) => boarding[slot - POOL]?.atConfirmation,
    rearDoors(time: number, open: Map<number, number>) {
      open.clear()
      function mark(exit?: ReturnType<typeof rearExit>) {
        if (!exit || time < exit.start || time > exit.at + 0.4) return
        const amount =
          smooth((time - exit.start) / Math.min(0.32, exit.duration * 0.78)) *
          (1 - smooth((time - exit.at - 0.16) / 0.24))
        open.set(exit.index, Math.max(open.get(exit.index) ?? 0, amount))
      }
      for (const m of changing.values()) {
        if (m.outside || time > m.exitAt + 0.32) continue
        const amount =
          smooth((time - (m.shift ? departure : m.start)) / 0.24) *
          (1 - smooth((time - m.exitAt - 0.09) / 0.23))
        open.set(m.from, Math.max(open.get(m.from) ?? 0, amount))
      }
      for (const t of trips) mark(t.exit)
      for (const p of people) mark(p.exit)
    },
    // Keep the same atlas slot while a row scrolls across the viewport.
    textureSlot(i: number) {
      if (i < 3 * POOL) return i
      return 3 * POOL + ((firstOverflow + i - 3 * POOL) % slotCount)
    },
    visibleOverflow(offset: number, height: number) {
      const range = overflowRange(stops, overflow.length, offset, height)
      firstOverflow = range.first
      slotCount = Math.max(slotCount, Math.ceil(range.count / 64) * 64)
      return range.count
    },
    queueHeight(outside: number) {
      if (chain === 'eth' && outside > POOL) return overflowStop(stops, outside - POOL - 1).y + 140
      return outside > 0 ? stops[Math.min(outside, POOL) - 1]!.y + 90 : 0
    },
    get changing() {
      return changing
    },
    get arriving() {
      return visibleArrivals
    },
    get arrivals() {
      return arrivals
    },
    get boarders() {
      return visibleBoarders
    },
    elapsed: (time: number) => time - departure,
    age: (time: number) => time - departure - hold,
  }
}
