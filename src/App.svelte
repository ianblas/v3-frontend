<script lang="ts">
  import { explorer, chooseExplorer, useTxStreet } from './explorerPreference.mjs'
  import { relayBase } from './relayBase.mjs'
  import { seasonalTheme, themeChoice, nextMidnight } from './season.mjs'
  import { laneScroll } from './laneScroll.mjs'
  import { coinColor } from './streetPaint.mjs'
  import { monitorFrames } from './frameMonitor'
  import AppearanceToggle from './AppearanceToggle.svelte'
  import { logo } from './appearance'
  import { refreshContracts, registry, observeProjects } from './contracts'
  import { onMount, setContext, tick } from 'svelte'
  import type { Spotlight, StartSpotlight } from './spotlight'
  import PoolComparison from './PoolComparison.svelte'
  import RollupPrototype from './RollupStreet.svelte'
  import ModLibrary from './mods/ModLibrary.svelte'
  import MoneroRecord from './MoneroRecord.svelte'
  import NativeData from './mods/NativeData.svelte'
  import { monero, moneroStream, cityMonero } from './monero'
  import Isabella from './Isabella.svelte'
  import { observeStreet, type StreetFeed } from './mods/streets'
  import type { Network as Coin } from './mods/types'
  import NetworkBoard from './mods/NetworkBoard.svelte'
  import PlayInvite from './mods/PlayInvite.svelte'
  import { activeMods, running, game, exitGame, warning as modWarning } from './mods/store'
  import { services } from './mods/core'
  import { policyCache } from './mods/policy.mjs'
  import Slot from './mods/Slot.svelte'
  import World from './mods/World.svelte'
  import Runtime from './mods/Runtime.svelte'
  import ModSettings from './mods/ModSettings.svelte'
  import type { Host } from './mods/sdk'
  import { additionalSources } from './mods/feeds.mjs'
  import { untrack } from 'svelte'
  import { compileFeatures, type Chain, type Street, isRollup } from './features'
  import StreetPicker from './StreetPicker.svelte'
  import FloatingWindow from './FloatingWindow.svelte'
  import { nextBase, type reconcilePool } from './projections.mjs'
  import { gasForecaster, waitingLabel } from './gasEstimate.mjs'
  import PoolDrawer from './PoolDrawer.svelte'
  import { discover } from './protocol.mjs'
  import type { forecast, Pool, Source } from './mempool'
  import RecentBlocks, { cache as blockCache } from './RecentBlocks.svelte'
  import { linkedBlocks } from './recentBlocks.mjs'
  import Network from './Network.svelte'
  import Explorer from './Explorer.svelte'
  import ThemePicker from './ThemePicker.svelte'
  import TaskMenu from './TaskMenu.svelte'
  import Lookup from './Lookup.svelte'
  import Address from './Address.svelte'
  import GlobalSearch from './GlobalSearch.svelte'
  import { dockLayout, followKey } from './taskbar.mjs'
  import Following from './Following.svelte'
  import ActivityHouse from './ActivityHouse.svelte'
  import { venues, projectAddress, projectInfo } from './venues.mjs'
  import Directory from './Directory.svelte'
  import House from './House.svelte'
  import {
    rollupsEnabled,
    streetsFromPath,
    changeStreet,
    targetHeight,
    windowId,
  } from './navigation.mjs'
  import { type Block, type Transaction, fetchBlock, short } from './live'
  import { ethStreetCount, type seating } from './seating.mjs'

  import { loadFollows, toggleFollow } from './follows'
  import { startup } from './site/boarding'
  import { addHead } from './site/explorer.mjs'
  import { readyState } from './site/firstFrame.mjs'
  import Tour from './Tour.svelte'
  import { showTour } from './site/tour.mjs'
  import { readFocus } from './sharing.mjs'
  import { loadWorkspace, windowName, workspaceKey } from './workspace.mjs'
  import { cacheBlock, readBlock } from './blockCache'
  const Lane = $derived($services.get('txstreet.lane@1'))
  const restored = loadWorkspace()
  let touring = $state(false)
  let opening = $state(startup?.active ?? false)
  let expired = $state(false)
  let registryReady = $state(false)
  const frames = $state({ eth: 0, btc: 0, ltc: 0, bch: 0 })
  const noPool = $state({ eth: false, btc: false, ltc: false, bch: false })
  const noBlock = $state({ eth: false, btc: false, ltc: false, bch: false })
  let settingsTab = $state(restored.settings)
  let selectedTheme = $state<ReturnType<typeof themeChoice>>('Auto')
  let options = $state({
    roofs: false,
    linked: false,
    tileCabins: true,
    showMaps: true,
    theme: seasonalTheme() as 'Default' | 'Holiday' | 'Matrix',
    motion: true,
    fps: 60,
    eth: 25,
    btc: 5,
    ltc: 5,
    bch: 5,
  })
  setContext('street-style', options)
  setContext('inspect-address', inspectAddress)
  try {
    const saved = JSON.parse(localStorage.getItem('lab-options') || '{}')
    const initialTheme = themeChoice(saved)
    selectedTheme = initialTheme
    if (initialTheme !== 'Auto') options.theme = initialTheme
    for (const k of ['roofs', 'linked', 'motion', 'tileCabins', 'showMaps'] as const)
      if (typeof saved[k] === 'boolean') options[k] = saved[k]
    for (const c of ['eth', 'btc', 'ltc', 'bch'] as const)
      if (Number.isInteger(saved[c]) && saved[c] > 0 && saved[c] <= (c === 'eth' ? 100 : 30))
        options[c] = saved[c]
    if ([15, 30, 60].includes(saved.fps)) options.fps = saved.fps
  } catch {}
  $effect(() => {
    if (selectedTheme !== 'Auto') {
      options.theme = selectedTheme
      return
    }
    let timer: number
    function syncSeason() {
      clearTimeout(timer)
      const now = new Date()
      options.theme = seasonalTheme(now)
      timer = window.setTimeout(syncSeason, nextMidnight(now))
    }
    syncSeason()
    document.addEventListener('visibilitychange', syncSeason)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', syncSeason)
    }
  })
  $effect(() => {
    try {
      localStorage.setItem(
        'lab-options',
        JSON.stringify({ ...options, theme: selectedTheme, manualTheme: selectedTheme !== 'Auto' }),
      )
    } catch {}
  })

  const chains: Chain[] = ['eth', 'btc', 'ltc', 'bch']
  const names = { eth: 'Ethereum', btc: 'Bitcoin', ltc: 'Litecoin', bch: 'Bitcoin Cash' }
  type Panel = import('svelte').Snippet<[string, boolean]>
  const panels = $state<Partial<Record<Chain, Panel>>>({})
  function openData(chain: Chain, data: string) {
    const key = chain + ':data:' + data
    if (!views[key])
      views = { ...views, [key]: { chain, data, initial: '', house: '', tab: '', block: null } }
    raise(key)
  }
  let historyByChain = $state.raw<Record<Chain, Block[]>>({ eth: [], btc: [], ltc: [], bch: [] })
  const lookingBack = $state<Partial<Record<Chain, boolean>>>({})
  const archives = $derived.by(() => {
    const rows = (c: Chain): Block[] => linkedBlocks(historyByChain[c], blockCache[c], 12)
    return { eth: rows('eth'), btc: rows('btc'), ltc: rows('ltc'), bch: rows('bch') }
  })
  const current = $derived({
    eth: historyByChain.eth[0] ?? null,
    btc: historyByChain.btc[0] ?? null,
    ltc: historyByChain.ltc[0] ?? null,
    bch: historyByChain.bch[0] ?? null,
  })
  let status = $state({
    eth: 'Connecting…',
    btc: 'Connecting…',
    ltc: 'Connecting…',
    bch: 'Connecting…',
  })
  let watch = $state<string[]>([])
  const xmr = 'xmr' as Chain
  const trackedChains = [...chains, xmr]
  let xmrWatch = $state<string[]>([])
  let cashWatch = $state<string[]>([])
  let liteWatch = $state<string[]>([])
  const followed = $derived({
    eth: watch.filter((x) => x.startsWith('0x')),
    btc: watch.filter((x) => !x.startsWith('0x')),
    ltc: liteWatch,
    bch: cashWatch,
    xmr: xmrWatch,
  })
  const tracing: Record<string, string> = {}
  const highlights: Record<string, Set<string> | undefined> = {}

  let locator = $state.raw<{ chain: Chain; id: string } | null>(null)
  function locate(chain: Chain, id: string) {
    if (!visible.includes(chain)) choose(0, chain)
    locator = { chain, id }
  }
  function inspectPin(c: Chain, id: string, block: Block | undefined, observation: string) {
    const key = pinKey(c, id)
    if (windows.has(key)) return raise(key)
    if (block) open(c, id, 'Transactions', block)
    else if (id.length === 42) {
      if ($registry[id] && current[c]) open(c, 'house:' + id)
      else inspectAddress(c, id)
    } else if (current[c] && pools[c]?.ids.includes(id)) pending(c, id)
    else display({ chain: c, initial: id, block: null, tab: '', house: '', observation })
  }
  const stops: Partial<Record<Chain, () => void>> = {}
  let snapshots = $state.raw<Record<Chain, Pool | null>>({
    eth: null,
    btc: null,
    ltc: null,
    bch: null,
  })
  // An inspector may receive a receipt before the next street poll. Keep
  // that evidence out of block history and out of the worker's delta base.
  type Inclusion = { height: number; hash: string; row: Pick<Transaction, 'id' | 'from' | 'nonce'> }
  let inclusions = $state.raw<Record<Chain, Inclusion[]>>({ eth: [], btc: [], ltc: [], bch: [] })
  // Do not rescan the Bitcoin inventory for an Ethereum update (or vice versa).
  const reconciled: Partial<Record<Chain, ReturnType<typeof reconcilePool>>> = {}
  const estimateGas = gasForecaster()
  const applyPolicy = policyCache()
  const ranker = $derived($running.find((m) => m.hooks.rank))
  const estimator = $derived($running.find((m) => m.hooks.estimateGas))
  const skin = $derived($running.find((m) => m.hooks.theme)?.hooks.theme)
  const displayOptions = $derived(skin ? { ...options, theme: 'Default' as const } : options)
  const pools = $derived.by(() => {
    function reconcile(c: Chain): Pool | null {
      const raw = snapshots[c],
        blocks = historyByChain[c]
      if (!raw) {
        delete reconciled[c]
        return null
      }
      const next = $services.get('txstreet.reconcile@1')(raw, blocks, reconciled[c], inclusions[c])
      reconciled[c] = next
      if (c === 'eth' && blocks.length) {
        const head = blocks[0]
        return applyPolicy(
          estimateGas(next.result, blocks, nextBase(head.baseFee ?? 0, head.used, head.limit)),
          c,
          blocks,
          ranker,
          estimator,
        )
      }
      return applyPolicy(next.result, c, blocks, ranker, estimator)
    }
    return {
      eth: reconcile('eth'),
      btc: reconcile('btc'),
      ltc: reconcile('ltc'),
      bch: reconcile('bch'),
    }
  })
  const prices = $state<Partial<Record<Chain, number>>>({})
  const estimates = $state<Partial<Record<Chain, string>>>({})
  const feeReadings = $state<Partial<Record<Chain, string>>>({})
  let poolStatus = $state({
    eth: 'Connecting to mempool…',
    btc: 'Connecting to mempool…',
    ltc: 'Connecting to mempool…',
    bch: 'Connecting to mempool…',
  })

  type Inspector = {
    chain: Chain
    data?: string
    address?: string
    block: Block | null
    observation?: string
    blockId?: string
    height?: number
    missing?: boolean
    initial: string
    tab: string
    house: string
    pool?: Pool
  }
  type Rect = { x: number; y: number; w: number; h: number }
  type Geometry = { rect: Rect; previous?: Rect }
  const initialViews: Record<string, Inspector> = {}
  const initialBounds: Record<string, Geometry> = {}
  const initialNames: Record<string, string> = {}
  for (const { key, target, geometry, name, height } of restored.windows) {
    if (target) initialViews[key] = { ...target, chain: target.chain as Chain, block: null, height }
    if (geometry) initialBounds[key] = geometry
    if (name) initialNames[key] = name
  }
  let views = $state.raw<Record<string, Inspector>>(initialViews)
  let stack = $state<string[]>(restored.windows.map((w) => w.key))
  let minimized = $state<string[]>(restored.windows.filter((w) => w.minimized).map((w) => w.key))
  // Set aside open windows for play without saving them as minimized.
  let parkedForPlay = $state<string[]>([])
  const bounds = $state<Record<string, Geometry>>(initialBounds)
  const aliases = $state<Record<string, string>>(initialNames)
  // Keep writes independent of street frames and network ticks. Flush the
  // last drag immediately on navigation, including a hard reload.
  let timer = 0
  function persist() {
    clearTimeout(timer)
    timer = 0
    try {
      const windows = stack.map((key) => ({
        key:
          key.includes(':bus:') && views[key]?.height
            ? views[key].chain + ':bus:h' + views[key].height
            : key,
        minimized: minimized.includes(key) && !parkedForPlay.includes(key),
        name: aliases[key],
        height: key.includes(':block:')
          ? (views[key]?.block?.height ?? views[key]?.height)
          : undefined,
        ...bounds[key],
      }))
      localStorage.setItem(workspaceKey, JSON.stringify({ settings: settingsTab, windows }))
    } catch {}
  }
  $effect(() => {
    for (const key of stack) {
      void bounds[key]
      void aliases[key]
    }
    void settingsTab
    void minimized
    void views
    clearTimeout(timer)
    timer = window.setTimeout(persist, 100)
  })
  onMount(monitorFrames)
  onMount(() => {
    for (const [key, v] of Object.entries(initialViews)) {
      if (v.blockId)
        readBlock(v.blockId).then((block) => {
          if (views[key] !== v) return
          views = { ...views, [key]: { ...v, block: block ?? null, missing: !block } }
        })
    }
    return () => clearTimeout(timer)
  })
  function controlsFor(key: string) {
    return {
      original: originalTitle(key),
      active: front === key,
      saved: bounds[key],
      save: (value: Geometry) => {
        bounds[key] = value
      },
      rename: (name: string) => {
        aliases[key] = windowName(name)
      },
    }
  }
  const front = $derived(stack.filter((key) => !minimized.includes(key)).at(-1))
  const windows = $derived(
    new Set([
      ...Object.keys(views),
      ...stack.filter(
        (key) =>
          ['settings', 'mods'].includes(key) ||
          key.startsWith('network:') ||
          key.startsWith('tool:'),
      ),
    ]),
  )
  const tasks = $derived([...windows].filter((key) => !pinKeys.has(key)))
  const pinKey = (c: Chain, id: string) =>
    c === xmr ? 'network:xmr~tx/' + id : followKey(c, id, windows)
  let barWidth = $state(innerWidth - 20)
  let recovered = $state.raw<Record<string, { height: number; hash: string }>>({})
  const pinEntries = $derived(
    trackedChains.flatMap((chain) =>
      [...new Set(followed[chain])].map((id) => ({ chain, id, key: pinKey(chain, id) })),
    ),
  )
  const pinKeys = $derived(new Set(pinEntries.map((p) => p.key)))
  const layout = $derived(dockLayout(barWidth, stack, front, tasks, pinKeys))
  const entries = $derived([
    ...pinEntries.map((p) => ({
      ...p,
      group: 'Following',
      name: aliases[p.key] || $registry[p.id]?.name || short(p.id),
      search: [aliases[p.key], p.chain, names[p.chain], p.id, $registry[p.id]?.name].join(' '),
    })),
    ...tasks.map((key) => {
      const v = views[key]
      return {
        key,
        group: minimized.includes(key) ? 'Minimized' : 'Open',
        name: title(key),
        chain: key.startsWith('network:xmr~') ? xmr : v?.chain,
        id: key.includes(':bus:') ? String(v?.height ?? '') : v?.initial,
        search: [title(key), v?.height, v?.initial, v?.address, v?.chain, v && names[v.chain]].join(
          ' ',
        ),
      }
    }),
  ])
  function pickTask(key: string, remove = false) {
    const pin = pinEntries.find((p) => p.key === key)
    if (!pin) return remove ? dismiss(key) : raise(key)
    if (remove) toggle(pin.chain, pin.id)
    else if (windows.has(key)) raise(key)
    else lookup(pin.chain, pin.id)
  }
  function lookup(c: Chain, id: string) {
    if (c === xmr) return inspectCoin(c, 'tx/' + id)
    const block = historyByChain[c].find((b) => b.rows.some((r) => r.id === id))
    inspectPin(c, id, block, '')
  }
  function remember(chain: Chain, id: string, height: number, hash: string) {
    const raw = snapshots[chain]
    if (raw?.ids.includes(id) && !historyByChain[chain].some((b) => b.height === height)) {
      const row = raw.rows.find((t) => t.id === id) ?? { id }
      inclusions = {
        ...inclusions,
        [chain]: [{ height, hash, row }, ...inclusions[chain].filter((e) => e.row.id !== id)].slice(
          0,
          128,
        ),
      }
    }
    if (!followed[chain].includes(id)) return
    const key = chain + ':tx:' + id
    recovered = { ...recovered, [key]: { height, hash } }
  }
  function savedRow(chain: Chain, id: string): Transaction | undefined {
    try {
      const tx = JSON.parse(localStorage.getItem('lab-row-' + chain + id) ?? 'null')
      if (tx?.id === id && typeof tx.amount === 'string' && Number.isFinite(tx.fee)) return tx
    } catch {}
  }
  function minimize(key: string) {
    minimized = [...minimized, key]
  }
  function title(key: string) {
    return aliases[key] || originalTitle(key)
  }
  function originalTitle(key: string) {
    if (key === 'settings') return 'Settings'
    if (key.startsWith('tool:'))
      return $running.find((m) => m.manifest.id === key.slice(5))?.manifest.name ?? 'Mod tool'
    if (key === 'mods') return 'Mod library'

    if (key.startsWith('network:')) {
      const [symbol, target] = key.slice(8).split('~')
      if (!target) return symbol.toUpperCase() + ' · Mod network'
      const [kind, id] = target.split('/')
      return (
        symbol.toUpperCase() +
        ' · ' +
        (kind === 'block'
          ? 'Block ' + short(id)
          : kind === 'height'
            ? 'Block #' + id
            : kind === 'tx'
              ? 'Tx ' + short(decodeURIComponent(id))
              : kind === 'shop'
                ? 'Activity · ' + id
                : id)
      )
    }
    const v = views[key]
    if (v.data)
      return (
        (v.chain === xmr ? 'Monero' : names[v.chain]) +
        ' · ' +
        v.data.replaceAll('_', ' ').replaceAll('~', '/')
      )
    if (v.address)
      return v.chain.toUpperCase() + ' · ' + ($registry[v.address]?.name || short(v.address))
    if (v.house === 'directory') return 'Ethereum projects'
    if (v.house)
      return (
        (projectInfo(v.house)?.name ??
          $registry[v.house]?.name ??
          venues[v.chain].find((item) => item.id === v.house)?.name ??
          v.house) + ' activity'
      )
    if (key.includes(':tx:')) return 'Tx ' + short(v.initial)
    if (key.includes(':bus:'))
      return names[v.chain] + ' · Block ' + (v.height ? '#' + v.height.toLocaleString() : '…')
    if (!v.block && !v.blockId) return 'Mempool · Connecting'
    if (v.pool) return 'Mempool' + ' · ' + new Date(v.pool.at).toLocaleTimeString()
    return (
      (v.tab === 'Stats' ? 'Stats ' : v.tab.startsWith('0x') ? short(v.tab) + ' ' : 'Block ') +
      '#' +
      (v.block?.height ?? v.height)?.toLocaleString()
    )
  }
  function raise(key: string) {
    if (parkedForPlay.includes(key)) parkedForPlay = parkedForPlay.filter((k) => k !== key)
    if (minimized.includes(key)) minimized = minimized.filter((k) => k !== key)
    if (stack.at(-1) !== key) stack = [...stack.filter((k) => k !== key), key]
  }
  function dismiss(key: string) {
    parkedForPlay = parkedForPlay.filter((k) => k !== key)
    stack = stack.filter((k) => k !== key)
    minimized = minimized.filter((k) => k !== key)
    delete aliases[key]
    delete bounds[key]
    if (key.includes(':block:')) {
      const id = views[key].block?.id ?? views[key].blockId
      if (id && !stack.some((k) => k.includes(':block:' + id + ':'))) void cacheBlock(id)
    }
    delete highlights[key]
    delete tracing[key]
    const next = { ...views }
    delete next[key]
    views = next
  }
  function inspectAddress(chain: Chain, address: string) {
    display({ chain, address, block: null, initial: '', house: '', tab: '' })
  }
  function display(view: Inspector) {
    const { chain, block, initial, pool, tab, house } = view
    if (block && initial.startsWith('bus:')) view.height = targetHeight(block, initial)
    const height =
      view.height ?? (!pool && !initial && tab === 'Overview' ? block?.height : undefined)
    const pinned =
      height &&
      Object.keys(views).find((k) => k.startsWith(chain + ':bus:') && views[k].height === height)
    if (pinned) {
      raise(pinned)
      return
    }
    const key = view.address
      ? chain + ':address:' + view.address
      : windowId(chain, block, initial, pool, tab, house)
    const existing = views[key]
    if (block && key.includes(':block:') && !existing?.block) void cacheBlock(block.id, block)
    // Preserve scroll, filters and geometry. Promote a pending transaction in place.
    if (!existing || (block && (!existing.block || (!pool && existing.pool))))
      views = { ...views, [key]: view }
    raise(key)
  }
  // Resolve by height even if the tab slept through the block or was reloaded.
  function loadHeight(key: string, view: Inspector, height: number) {
    const waiting = { ...view, height, block: null, pool: undefined, missing: false }
    views = { ...views, [key]: waiting }
    fetchBlock(view.chain, String(height))
      .then((block) => {
        if (views[key] === waiting)
          views = { ...views, [key]: { ...waiting, block, tab: 'Overview' } }
      })
      .catch(() => {
        if (views[key] === waiting) views = { ...views, [key]: { ...waiting, missing: true } }
      })
  }
  // Fill in a pin opened before its feed arrived without stealing focus.
  $effect(() => {
    for (const [key, view] of Object.entries(views)) {
      if (view.address || view.data) continue
      if (key.includes(':bus:')) {
        const chain = view.chain
        const head = current[chain]
        if (!head) continue
        // Old workspaces only stored the queue index. Bind it once at first head.
        const height = view.height ?? targetHeight(head, view.initial)
        const confirmed = historyByChain[chain].find((b) => b.height === height)
        if (confirmed) {
          if (view.block?.id !== confirmed.id || view.pool) {
            delete highlights[key]
            delete tracing[key]
            views = {
              ...views,
              [key]: { chain, height, block: confirmed, tab: 'Overview', initial: '', house: '' },
            }
          }
        } else if (height <= head.height) {
          if (view.pool || (!view.block && view.missing === undefined)) {
            delete highlights[key]
            delete tracing[key]
            loadHeight(key, view, height)
          }
        } else if (!view.pool && (pools[chain] || view.height == null || view.block)) {
          const pool = pools[chain] ?? undefined
          views = {
            ...views,
            [key]: {
              chain,
              height,
              pool,
              block: pool ? head : null,
              initial: 'bus:' + (height - head.height - 1),
              tab: '',
              house: '',
            },
          }
        }
        continue
      }
      if (!key.includes(':tx:')) {
        if (view.block) continue
        const { chain, blockId } = view
        const block = blockId ? historyByChain[chain].find((b) => b.id === blockId) : current[chain]
        const pool = blockId || view.house ? undefined : pools[chain]
        if (block && pool !== null) {
          views = { ...views, [key]: { ...view, block, pool } }
          if (blockId) void cacheBlock(blockId, block)
        }
        continue
      }
      if (view.block && !view.pool) continue
      const { chain, initial } = view
      const block = historyByChain[chain].find((b) => b.rows.some((row) => row.id === initial))
      const pool = pools[chain]
      const head = current[chain]
      if (block)
        views = { ...views, [key]: { ...view, block, pool: undefined, tab: 'Transactions' } }
      else if (!view.block && head && pool?.ids.includes(initial))
        views = { ...views, [key]: { ...view, block: head, pool } }
    }
  })
  function pending(chain: Chain, initial = '', block = current[chain], pool = pools[chain]) {
    if (block && pool) display({ chain, block, pool, initial, tab: '', house: '' })
  }
  function open(chain: Chain, id = '', tab = 'Overview', block = current[chain]) {
    if (!block) return
    if (id.startsWith('house:')) {
      const address =
        chain === 'eth'
          ? id === 'house:directory' || $registry[id.slice(6)]
            ? id.slice(6)
            : Object.keys($registry).find((a) => $registry[a].house === id.slice(6))
          : venues[chain].find((v) => v.id === id.slice(6))?.id
      if (address)
        display({
          chain,
          block,
          house: chain === 'eth' ? projectAddress(address) : address,
          tab: '',
          initial: '',
        })
      return
    }
    display({ chain, block, house: '', tab, initial: id })
  }
  // Each pane can tick independently. Reuse the other pane's fleet and ID
  // index until its own inventory, head or bus limit changes.
  const forecasts: Partial<
    Record<
      Chain,
      {
        inventory: Pool
        pins: string[]
        pool: Pool
        projections: ReturnType<typeof forecast>
        backlog: number
        block: Block
        limit: number
        seats: ReturnType<typeof seating>
        buses: ReturnType<typeof forecast>
      }
    >
  > = {}
  const streets = $derived.by(() => {
    function get(c: Chain) {
      const p = pools[c],
        b = current[c]
      if (!p || !b) {
        delete forecasts[c]
        return undefined
      }
      const cached = forecasts[c],
        limit = options[c]
      if (
        cached?.inventory === p &&
        cached.pins === followed[c] &&
        cached.block === b &&
        cached.limit === limit
      )
        return cached
      const projections = $services.get('txstreet.forecast@1')(c, p, b, limit)
      const { pool, buses } = $services.get('txstreet.inventory@1')(
        c,
        p,
        projections,
        b.baseFee,
        followed[c],
      )
      const backlog = Math.max(0, p.ids.length - projections.reduce((n, bus) => n + bus.count, 0))
      return (forecasts[c] = {
        inventory: p,
        pins: followed[c],
        pool,
        projections,
        backlog,
        block: b,
        limit,
        buses,
        seats: $services.get('txstreet.seating@1')(pool, buses, c, p.rows),
      })
    }
    return { eth: get('eth'), btc: get('btc'), ltc: get('ltc'), bch: get('bch') }
  })
  let marketSupported = $state(false)
  let discoverySupported = $state(false)
  $effect(() => {
    if (
      discoverySupported &&
      (visible.includes('eth') ||
        followed.eth.length ||
        Object.values(views).some((v) => v.chain === 'eth'))
    )
      return observeProjects()
  })
  let earlyCity = $state(false)
  let comparisonSupported = $state(false)
  let discovered = $state.raw<Source[]>([])
  const cityFeeds = $state<Record<string, boolean>>({})
  for (const coin of ['btc', 'ltc', 'bch', 'xmr']) {
    try {
      cityFeeds[coin] = localStorage.getItem('lab-' + coin + '-source') === 'txcity'
    } catch {}
  }
  function chooseCity(coin: string, on: boolean) {
    if (!!cityFeeds[coin] === on) return
    cityFeeds[coin] = on
    try {
      localStorage.setItem('lab-' + coin + '-source', on ? 'txcity' : 'default')
    } catch {}
    if (coin === 'xmr') return
    const c = coin as Chain
    snapshots = { ...snapshots, [c]: null }
    poolStatus[c] = 'Connecting to mempool…'
    if (stops[c]) connect(c)
  }
  const adapters = $derived([
    cityFeeds.xmr ? cityMonero : monero,
    ...$running.filter(
      (m) => m.manifest.network && m.manifest.network.symbol !== 'xmr' && m.hooks.fetchStreet,
    ),
  ])
  const coins = $derived<Record<string, Coin>>(
    Object.fromEntries(adapters.map((m) => [m.manifest.network!.symbol, m.manifest.network!])),
  )
  const modNetworks = $derived(
    $activeMods.flatMap((m) => (m.network && !coins[m.network.symbol] ? [m.network] : [])),
  )
  let feeds = $state.raw<Record<string, StreetFeed>>({})
  function inspectCoin(c: string, target: string) {
    raise('network:' + c + '~' + target)
  }
  function selectCoin(symbol: string) {
    if (!coins[symbol]) return raise('network:' + symbol)
    if (!visible.includes(symbol as Street)) choose(0, symbol as Street)
    dismiss('mods')
  }
  function coinPick(c: string, id: string) {
    const head = feeds[c]?.archive[0]
    if (!head) return
    if (id.startsWith('bus:')) inspectCoin(c, 'height/' + (head.height + 1 + Number(id.slice(4))))
    else if (id === 'confirmed') inspectCoin(c, 'height/' + head.height)
    else if (id.startsWith('house:')) inspectCoin(c, 'shop/' + id.slice(6))
    else inspectCoin(c, 'tx/' + encodeURIComponent(id.replace(/^confirmed:/, '')))
  }
  const sources = $derived<Source[]>([...discovered, ...additionalSources($activeMods)])
  // Stop a removed or updated feed even when the settings window is closed.
  $effect(() => {
    const selected = source
    if (!selected?.relay) return
    const same = sources.find((s) => s.id === selected.id)
    if (
      same?.relay === selected.relay &&
      same?.wire === selected.wire &&
      same?.pollMs === selected.pollMs &&
      same?.name === selected.name
    )
      return
    untrack(() => selectSource(discovered[0]))
  })
  let source = $state.raw<Source>()
  let blockNames = $state<Record<Chain, string>>({
    eth: 'Ethereum relay',
    btc: 'Bitcoin relay',
    ltc: 'Litecoin relay',
    bch: 'Chaingraph',
  })
  let discoveryError = $state('')
  let endEthPool: (() => void) | undefined
  function startPool(c: Chain, provider?: Source) {
    const plugin = provider?.relay
      ? $running.find((m) => 'mod_' + m.manifest.id === provider.id)
      : undefined
    const decode = plugin?.hooks.decodePool
    return $services.get('txstreet.pool@1')(
      c,
      (p) => {
        if (opening) noPool[c] = !p
        poolStatus[c] = p ? '' : 'Pending unavailable'
        snapshots = { ...snapshots, [c]: p }
      },
      provider,
      plugin && decode ? (value) => decode(value, plugin.prefs) : undefined,
    )
  }

  function selectSource(next?: Source) {
    endEthPool?.()
    source = next
    snapshots = { ...snapshots, eth: null }
    if (opening) noPool.eth = !next
    if (!next) {
      endEthPool = undefined
      poolStatus.eth = 'No pending source selected'
      try {
        localStorage.removeItem('lab-eth-source')
      } catch {}
      return
    }
    poolStatus.eth = 'Connecting to ' + next.name + '…'
    if (stops.eth) endEthPool = startPool('eth', next)
    try {
      localStorage.setItem('lab-eth-source', next.id)
    } catch {}
  }
  onMount(() => {
    const stop = new AbortController()
    let retry: number
    async function load() {
      try {
        const res = await fetch(relayBase + '/capabilities', {
          signal: AbortSignal.any([stop.signal, AbortSignal.timeout(6000)]),
        })
        if (!res.ok) throw Error()
        const info = await res.json()
        if (stop.signal.aborted) return
        discovered = discover(info).map(({ id, name, pollMs }: Source) => ({ id, name, pollMs }))
        earlyCity = info.modules?.includes('txcity-early') === true
        comparisonSupported = info.modules?.includes('pool-comparison') === true
        marketSupported = info.modules?.includes('market') === true
        discoverySupported = info.modules?.includes('observed-projects') === true
        discoveryError = ''
        for (const c of chains)
          if (typeof info.blockSources?.[c] === 'string') blockNames[c] = info.blockSources[c]
        let saved = ''
        try {
          saved = localStorage.getItem('lab-eth-source') ?? ''
        } catch {}
        if (!source?.relay) selectSource(sources.find((s) => s.id === saved) ?? discovered[0])
      } catch {
        if (stop.signal.aborted) return
        discoveryError = 'Could not discover compatible pending sources. Retrying…'
        if (!source?.relay) {
          if (opening) noPool.eth = true
          poolStatus.eth = 'Source discovery unavailable'
        }
        retry = window.setTimeout(load, 8000)
      }
    }
    void load()
    return () => {
      stop.abort()
      clearTimeout(retry)
    }
  })
  function connect(c: Chain) {
    stops[c]?.()
    status[c] = 'Connecting…'
    const stopPool =
      c === 'eth'
        ? () => {
            endEthPool?.()
            endEthPool = undefined
          }
        : startPool(
            c,
            cityFeeds[c] ? { id: 'txcity', name: 'TxCity · limited', pollMs: 10500 } : undefined,
          )
    const acceptBlock = (b: Block) => {
      const tip = historyByChain[c][0]
      const fork =
        tip && (b.height <= tip.height || (b.height === tip.height + 1 && tip.id !== b.parent))
      if (inclusions[c].length) {
        const keep = fork
          ? []
          : inclusions[c].filter((e) => e.height !== b.height && e.height + 12 > b.height)
        if (keep.length !== inclusions[c].length) inclusions = { ...inclusions, [c]: keep }
      }
      historyByChain = { ...historyByChain, [c]: addHead(historyByChain[c], b) }
    }
    if (c === 'eth' && source) endEthPool = startPool(c, source)
    const stopBlocks = $services.get('txstreet.blocks@1')(c, acceptBlock, (msg) => {
      if (opening) noBlock[c] = !!msg
      status[c] = msg
    })
    stops[c] = () => {
      stopPool()
      stopBlocks()
    }
  }
  function toggle(chain: Chain, id: string) {
    id = id.toLowerCase()
    if (id.length !== 42) {
      const key = 'lab-row-' + chain + id
      const row = pools[chain]?.rows.find((t) => t.id === id)
      if (row && !followed[chain].includes(id)) {
        try {
          localStorage.setItem(key, JSON.stringify(row))
        } catch {}
      }
    }
    if (!followed[chain].includes(id) && id.length !== 42) locator = { chain, id }
    else if (locator?.chain === chain && locator.id === id) locator = null
    if (chain === xmr) xmrWatch = toggleFollow('xmr', xmrWatch, id)
    else if (chain === 'bch') cashWatch = toggleFollow(chain, cashWatch, id)
    else if (chain === 'ltc') liteWatch = toggleFollow(chain, liteWatch, id)
    else watch = toggleFollow(chain, watch, id)
  }

  let error = $state('')
  const active = $derived.by(() => {
    const on = $running.flatMap((m) => (m.hooks.decoration ? [m.hooks.decoration(m.prefs)] : []))
    return Object.fromEntries(
      [...chains, ...Object.keys(coins)].map((c) => [c, compileFeatures(c as Chain, on)]),
    )
  })

  onMount(() => {
    const assets = refreshContracts()
    let cancelled = false
    const registryTimer = window.setTimeout(() => (registryReady = true), 1800)
    void assets.finally(() => (registryReady = true))
    const deadline = window.setTimeout(() => (expired = true), 7500)
    if (startup)
      void startup.finished.then(() => {
        if (!cancelled) opening = false
        clearTimeout(deadline)
      })
    const refresh = setInterval(refreshContracts, 3600000)
    xmrWatch = loadFollows('xmr')
    cashWatch = loadFollows('bch')
    liteWatch = loadFollows('ltc')
    watch = loadFollows('eth')
    // Consume a shared page's selection once. Subsequent reloads use the workspace.
    const url = new URL(location.href)
    const item = readFocus(url)
    touring = !item && showTour(url, stack.length > 0 || !!Lane)
    if (url.searchParams.has('tour')) {
      url.searchParams.delete('tour')
      history.replaceState(history.state, '', url)
    }
    if (item) {
      if (item.chain === xmr && item.kind === 'block') inspectCoin(xmr, 'block/' + item.id)
      else if (item.kind === 'block') {
        void fetchBlock(item.chain, item.id)
          .then((b) => open(item.chain, '', 'Overview', b))
          .catch(() => {
            console.warn('Shared block unavailable')
          })
      } else if (item.kind === 'address') inspectAddress(item.chain, item.id)
      else {
        lookup(item.chain, item.id)
        locate(item.chain, item.id)
      }
      url.searchParams.delete(item.kind)
      history.replaceState(history.state, '', url)
    }
    return () => {
      cancelled = true
      clearTimeout(registryTimer)
      clearTimeout(deadline)
      clearInterval(refresh)
      for (const stop of Object.values(stops)) stop()
    }
  })
  const RollupStreet = rollupsEnabled ? RollupPrototype : null
  const streetNames = $derived({
    ...names,
    arb: 'Arbitrum One',
    base: 'Base',
    ...Object.fromEntries(Object.values(coins).map((n) => [n.symbol, n.name])),
  })
  function readStreets() {
    const pair = streetsFromPath(location.pathname, rollupsEnabled, Object.keys(coins)) as Street[]
    if (
      !rollupsEnabled &&
      /^\/v\/(?:[a-z0-9]+-)?(?:arb|arbi|arbitrum|base)(?:-|$)/i.test(location.pathname)
    )
      history.replaceState(
        history.state,
        '',
        '/v/' + pair.join('-') + location.search + location.hash,
      )
    return pair
  }
  let pair = $state<Street[]>(readStreets())
  let narrow = $state(innerWidth < 760)
  const visible = $derived(narrow ? [pair[0]] : pair)
  // Browser extensions finish loading after the initial URL is parsed.
  $effect(() => {
    const symbols = Object.keys(coins)
    untrack(() => {
      const remaining = pair.filter((c) => isRollup(c) || chains.includes(c) || symbols.includes(c))
      if (remaining.length !== pair.length) {
        pair = remaining.length ? remaining : ['eth', 'btc']
        history.replaceState(
          history.state,
          '',
          '/v/' + pair.join('-') + location.search + location.hash,
        )
        window.dispatchEvent(new Event('txstreetroute'))
      } else if (symbols.length && location.pathname.startsWith('/v/')) {
        const restored = readStreets()
        if (restored.join() !== pair.join()) pair = restored
      }
    })
  })
  // A custom network may finish loading after navigation from the explorer.
  $effect(() => {
    const url = new URL(location.href)
    const symbol = url.pathname.split('/')[2]
    const shop = url.searchParams.get('shop')
    if (!shop || !Object.hasOwn(coins, symbol)) return
    const network = coins[symbol]
    if (!(network.shops ?? [{ id: 'network' }]).some((s) => s.id === shop)) return
    url.searchParams.delete('shop')
    history.replaceState(history.state, '', url)
    untrack(() => inspectCoin(symbol, 'shop/' + shop))
  })
  const subscriptions = new Map<string, { stop: () => void; read: unknown; prefs: string }>()
  $effect(() => {
    const wanted = new Set<string>(visible)
    if (xmrWatch.length || stack.some((k) => k.startsWith('xmr:data:'))) wanted.add(xmr)
    for (const key of stack) if (key.startsWith('network:')) wanted.add(key.slice(8).split('~')[0])
    for (const [id, sub] of subscriptions) {
      const mod = adapters.find((m) => m.manifest.network!.symbol === id)
      if (
        !wanted.has(id) ||
        !mod ||
        mod.hooks.fetchStreet !== sub.read ||
        JSON.stringify(mod.prefs) !== sub.prefs
      ) {
        sub.stop()
        subscriptions.delete(id)
        untrack(() => {
          const next = { ...feeds }
          delete next[id]
          feeds = next
        })
      }
    }
    for (const mod of adapters) {
      const id = mod.manifest.network!.symbol
      if (wanted.has(id) && !subscriptions.has(id)) {
        const stop = untrack(() =>
          observeStreet(
            mod,
            (state) => {
              feeds = { ...feeds, [id]: state }
            },
            $services.get('txstreet.seating@1'),
            id === xmr && !cityFeeds.xmr ? moneroStream : undefined,
          ),
        )
        subscriptions.set(id, {
          stop,
          read: mod.hooks.fetchStreet,
          prefs: JSON.stringify(mod.prefs),
        })
      }
    }
  })
  onMount(() => () => {
    for (const sub of subscriptions.values()) sub.stop()
  })
  let launched = $state('')
  const world = $derived($running.find((m) => m.hooks.app && m.manifest.id === launched))
  $effect(() => {
    if (launched && !world) launched = ''
  })
  const play = $derived($running.find((m) => m.manifest.id === $game.mod?.id)?.play)
  $effect(() => {
    const start = play
    if (!start) return
    return untrack(() => {
      parkedForPlay = stack.filter((key) => !minimized.includes(key))
      minimized = [...minimized, ...parkedForPlay]
      const cleanup = start(exitGame)
      return () => {
        cleanup()
        minimized = minimized.filter((key) => !parkedForPlay.includes(key))
        parkedForPlay = []
      }
    })
  })
  const modHost: Host = {
    get sceneMods() {
      return $running
    },
    get skin() {
      return skin
    },
    get services() {
      return $services
    },
    get visible() {
      return visible
    },
    get heads() {
      return {
        ...current,
        ...Object.fromEntries(Object.entries(feeds).map(([c, f]) => [c, f.archive[0] ?? null])),
      }
    },
    get pools() {
      return {
        ...pools,
        ...Object.fromEntries(Object.entries(feeds).map(([c, f]) => [c, f.live?.pool ?? null])),
      }
    },
    get streets() {
      return {
        ...streets,
        ...Object.fromEntries(Object.entries(feeds).map(([c, f]) => [c, f.live])),
      }
    },
    inspect: (c, id) =>
      coins[c]
        ? inspectCoin(c, 'tx/' + encodeURIComponent(id))
        : chains.includes(c as Chain) && lookup(c as Chain, id),
    address: inspectAddress,
    block: (c, b) =>
      coins[c]
        ? inspectCoin(c, 'height/' + b.height)
        : chains.includes(c as Chain) && open(c as Chain, '', 'Overview', b),
    open: (id) => raise('tool:' + id),
    launch: (id) => (launched = id),
  }
  setContext('txstreet-host', modHost)
  const lanes = laneScroll()
  const roadHover = $state([false, false])
  let linkHover = $state(false),
    linkFocus = $state(false)
  const canLink = $derived(visible.length === 2 && !visible.some(isRollup))
  $effect(() => {
    lanes.link(canLink && options.linked)
    if (!canLink) linkHover = linkFocus = false
  })
  const toggleLink = () => {
    options.linked = !options.linked
  }
  const marker = $state({ x: 0, y: 0, radius: 0 })
  setContext('street-marker', marker)
  let spotlight: Spotlight | undefined
  setContext<StartSpotlight>('street-spotlight', (chain, id, report) => {
    if (!visible.includes(chain)) {
      report(chain.toUpperCase() + ' street hidden')
      return () => {}
    }
    const request = { chain, id, marker, report }
    spotlight = request
    return () => {
      if (spotlight === request) {
        spotlight = undefined
        marker.radius = 0
      }
    }
  })
  $effect(() => {
    if (pair.some((c) => isRollup(c) || coins[c]))
      document.title = pair.map((c) => streetNames[c]).join(' & ') + ' | TxStreet'
  })
  let panes = $state<HTMLElement>()
  function setStreets(next: Street[]) {
    pair = next
    history.pushState(null, '', '/v/' + pair.join('-') + location.search + location.hash)
    window.dispatchEvent(new Event('txstreetroute'))
  }
  function choose(i: number, c: Street) {
    if (visible[i] === c) return
    setStreets(changeStreet(pair, i, c, narrow))
  }
  async function showOnly(c: Street) {
    setStreets([c])
    // The right-hand trigger disappears when its street becomes the only one.
    await tick()
    panes?.querySelector<HTMLButtonElement>('.picker .trigger')?.focus({ preventScroll: true })
  }
  function navigate() {
    pair = readStreets()
  }
  $effect(() => {
    // Keep observations flowing for inspectors even if their street is hidden.
    const wanted = new Set([
      ...visible,
      ...Object.values(views)
        .filter((v) => !v.address || v.chain === 'eth')
        .map((v) => v.chain),
    ])
    for (const c of chains) {
      if (wanted.has(c) || followed[c].length) {
        if (!stops[c]) connect(c)
      } else if (stops[c]) {
        stops[c]?.()
        delete stops[c]
        snapshots = { ...snapshots, [c]: null }
        historyByChain = { ...historyByChain, [c]: [] }
        inclusions = { ...inclusions, [c]: [] }
        poolStatus[c] = 'Connecting to mempool…'
      }
    }
  })
  $effect(() => {
    if (!opening || !startup?.active) return
    if (error || Lane || visible.some(isRollup)) {
      void startup.reveal()
      return
    }
    let all = true
    for (const c of visible) {
      if (isRollup(c)) continue
      const state = readyState(
        frames[c],
        !!feeds[c]?.error || noBlock[c],
        !!feeds[c] || noPool[c],
        expired,
      )
      const labels = c === 'eth' && !registryReady && state.ready
      startup.report(c, labels ? 'Loading projects…' : state.label, state.state)
      if (!state.ready || labels) all = false
    }
    if (all) void startup.reveal()
  })
  const noWatches: string[] = []
  function mountStreet(host: HTMLDivElement, index: number) {
    let stopped = false,
      dispose: (() => void) | undefined
    // Start network observations and render the controls while Pixi loads.
    import('./scene')
      .then(({ street }) =>
        stopped
          ? () => {}
          : street(
              host,
              () => {
                const c = visible[index]
                return c && !isRollup(c) ? c : undefined
              },
              index === 1,
              (c) => ({
                network: coins[c],
                single: !canLink,
                linkHot: linkHover || linkFocus,
                roadHover: roadHover[0] || roadHover[1],
                registry: $registry,
                time: performance.now() / 1000,
                options: displayOptions,
                skin,
                mods: $running,
                features: active[c],
                watch: followed[c] ?? noWatches,
                spotlight,
                locate: locator?.chain === c ? locator : undefined,
                highlights:
                  highlights[
                    stack
                      .filter(
                        (k) => k.startsWith(c + ':bus:') && !minimized.includes(k) && highlights[k],
                      )
                      .at(-1) ?? ''
                  ],
                focus:
                  tracing[
                    stack
                      .filter(
                        (k) =>
                          (k.startsWith(c + ':bus:') ||
                            (c === xmr && /^network:xmr~(height|block)\//.test(k))) &&
                          !minimized.includes(k) &&
                          tracing[k],
                      )
                      .at(-1) ?? ''
                  ] || '',
                archive: feeds[c]?.archive ?? archives[c] ?? [],
                browse: (on) => (lookingBack[c] = on),
                inspect: (block, id) =>
                  coins[c]
                    ? inspectCoin(c, id ? 'tx/' + encodeURIComponent(id) : 'height/' + block.height)
                    : open(c, id, 'Overview', block),
                head: feeds[c]?.archive[0] ?? current[c] ?? null,
                estimate: feeds[c]?.rate ?? estimates[c],
                price: prices[c],
                live: feeds[c]?.live ?? streets[c],
              }),
              (c, id) =>
                coins[c]
                  ? coinPick(c, id)
                  : id.startsWith('confirmed')
                    ? open(c, id.slice(10))
                    : id.startsWith('house:')
                      ? open(c, id)
                      : pending(c, id),
              lanes,
              toggleLink,
              (on) => (linkHover = on),
              (on) => (roadHover[index] = on),
              opening
                ? (c, phase) => {
                    if (!opening || stopped) return true
                    frames[c] = phase
                    return phase === 3
                  }
                : undefined,
            ),
      )
      .then((cleanup) => {
        if (stopped) cleanup()
        else dispose = cleanup
      })
      .catch((e) => {
        if (!stopped) error = 'Unable to start PixiJS. Check WebGL support and reload.'
        console.error(e)
      })
    return () => {
      stopped = true
      dispose?.()
    }
  }
</script>

<svelte:window
  onpagehide={() => {
    if (timer) persist()
  }}
  onpopstate={navigate}
  onstorage={(e) => {
    if (e.key === 'lab-follow') watch = loadFollows('eth')
    if (e.key === 'lab-follow-xmr') xmrWatch = loadFollows('xmr')
    if (e.key === 'lab-follow-bch') cashWatch = loadFollows('bch')
    if (e.key === 'lab-follow-ltc') liteWatch = loadFollows('ltc')
  }}
  onresize={() => (narrow = innerWidth < 760)}
  onkeydown={(e) => {
    if (e.target instanceof Element && e.target.closest('dialog')) return
    const top = front
    if (top && e.key === 'Escape' && !e.repeat && !e.defaultPrevented) dismiss(top)
  }}
/>
{#snippet network(c: Chain)}
  {#if c === xmr && feeds.xmr?.archive[0]}
    <Network
      chain={c}
      name="Monero"
      monero={feeds.xmr}
      recent={feeds.xmr.archive}
      block={feeds.xmr.archive[0]}
      pool={feeds.xmr.live?.pool ?? null}
      feed={cityFeeds.xmr ? 'TxCity · limited' : 'Monero relay'}
      unavailable={feeds.xmr.error ?? 'Blocks only'}
      processorHistory={false}
      {marketSupported}
      onFee={() => {}}
      register={(panel) => {
        panels[c] = panel
        return () => {
          if (panels[c] === panel) delete panels[c]
        }
      }}
      detach={(section) => openData(c, section)}
      explore={(b) => inspectCoin(c, 'height/' + b.height)}
      inspect={(id) => inspectCoin(c, 'tx/' + id)}
    />
  {:else if current[c]}<Network
      chain={c}
      name={names[c]}
      onFee={(value, estimate, price) => {
        prices[c] = price
        feeReadings[c] = value
        estimates[c] = estimate
      }}
      processorHistory={c !== 'bch' &&
        (c !== 'eth' || (source?.id === 'publicnode' && !source.relay))}
      backlog={streets[c]?.backlog}
      streetCount={c === 'eth' && streets.eth ? ethStreetCount(streets.eth) : undefined}
      {marketSupported}
      estimated={streets[c]?.seats.estimated}
      feed={pools[c]?.sourceName ?? blockNames[c]}
      unavailable={poolStatus[c]}
      register={(panel) => {
        panels[c] = panel
        return () => {
          if (panels[c] === panel) delete panels[c]
        }
      }}
      detach={(section) => openData(c, section)}
      block={current[c]}
      pool={pools[c]}
      recent={historyByChain[c]}
      explore={(b) => open(c, '', 'Overview', b)}
      inspect={(id, b) => (b ? open(c, id, 'Overview', b) : lookup(c, id))}
    />{/if}
{/snippet}
<div class="lab" data-theme={skin?.id ?? options.theme}>
  {#each $running as extension (extension.manifest.id)}
    {#if extension.hooks.start}
      {#key extension.hooks.start}
        {#key JSON.stringify(extension.prefs)}
          <Runtime mod={extension} host={modHost} />
        {/key}
      {/key}
    {/if}
  {/each}
  {#if $game.invitation && !opening}
    <PlayInvite mod={$game.invitation} />
  {/if}
  {#if $modWarning}
    <div class="gameError" role="alert">
      {$modWarning}
      <a href="/mods">Manage mods</a>
      <button onclick={() => modWarning.set('')}>Dismiss</button>
    </div>
  {:else if $game.error}
    <div class="gameError" role="status">
      {$game.error}
      <button onclick={exitGame}>Dismiss</button>
    </div>
  {/if}
  <Slot area="overlay" />
  {#if world}<World
      id={world.manifest.id}
      name={world.manifest.name}
      close={() => (launched = '')}
    />{/if}
  {#each trackedChains as c}
    {#if c !== xmr && lookingBack[c] && visible.includes(c)}
      <div hidden>
        <RecentBlocks chain={c} recent={historyByChain[c]} chart openBlock={() => {}} />
      </div>
    {/if}
    {#if !visible.includes(c) && Object.keys(views).some((k) => k.startsWith(c + ':data:'))}
      <div hidden>{@render network(c)}</div>
    {/if}
  {/each}
  <header>
    <a href="/" aria-label="TxStreet home" class="tx-brand">
      <img src={$logo} alt="TxStreet" class="logo" />
    </a>
    <GlobalSearch
      chains={feeds.xmr ? trackedChains : chains}
      names={{ ...names, [xmr]: 'Monero' }}
      blocks={{ ...historyByChain, [xmr]: feeds.xmr?.archive ?? [] }}
      inspectShop={(symbol, id) => {
        if (Object.hasOwn(coins, symbol)) return inspectCoin(symbol, 'shop/' + id)
        const chain = symbol as Chain
        if (venues[chain]?.some((v) => v.id === id))
          display({ chain, block: current[chain] ?? null, house: id, initial: '', tab: '' })
      }}
      browseProjects={() => open('eth', 'house:directory')}
      inspectProject={(address) =>
        display({ chain: 'eth', block: current.eth ?? null, house: address, initial: '', tab: '' })}
      pools={{ ...pools, [xmr]: feeds.xmr?.live?.pool ?? null }}
      {followed}
      source={source?.relay ? undefined : source?.id}
      inspectTx={(chain, id, b) =>
        chain === xmr
          ? lookup(chain, id)
          : b
            ? open(chain, id, 'Transactions', b)
            : lookup(chain, id)}
      inspectBlock={(chain, b) =>
        chain === xmr ? inspectCoin(chain, 'block/' + b.id) : open(chain, '', 'Overview', b)}
      {inspectAddress}
    />
    <div class="toolsMenu">
      <Slot area="toolbar" />
      <AppearanceToggle />
      <button class="settings" aria-label="Mods" title="Mod library" onclick={() => raise('mods')}>
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linejoin="round"
        >
          <path d="M4 5h5a3 3 0 1 1 6 0h4v5a3 3 0 1 1 0 6v4h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6z" />
        </svg><span>Mods</span>
      </button>
      <button
        class="settings"
        aria-label="Settings"
        title="Settings"
        onclick={() => raise('settings')}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path d="M2 7h6m4 0h10M2 17h10m4 0h6" /><circle cx="10" cy="7" r="2.5" /><circle
            cx="14"
            cy="17"
            r="2.5"
          />
        </svg>
        <span>Settings</span>
      </button>
    </div>
  </header>
  {#if touring && !opening && !error}
    <Tour
      single={!canLink}
      customLane={!!Lane}
      done={() => {
        touring = false
      }}
    />
  {/if}
  <main
    bind:this={panes}
    aria-label={visible.map((c) => streetNames[c]).join(' and ') + ' transaction visualizer'}
  >
    {#each visible as c, i (i)}
      <section style:--accent={coins[c]?.color ?? coinColor[c]}>
        {#snippet picker(block: Block | null, message: string)}
          <StreetPicker
            chain={c}
            other={visible[1 - i]}
            names={streetNames}
            nativeCoins={coins}
            networks={modNetworks}
            openNetwork={selectCoin}
            {block}
            feeText={coins[c]
              ? (feeds[c]?.rate ?? message)
              : isRollup(c)
                ? undefined
                : feeReadings[c]}
            status={message}
            label={visible.length === 1 ? 'Street' : i ? 'Right street' : 'Left street'}
            choose={(coin) => choose(i, coin)}
            only={pair.length === 2 ? () => showOnly(c) : undefined}
            split={!narrow && pair.length === 1 ? (coin) => choose(1, coin) : undefined}
          />
          {#if !narrow && pair.length === 1}
            <button class="compare" onclick={() => choose(1, c === 'eth' ? 'btc' : 'eth')}>
              + Compare
            </button>
          {/if}
        {/snippet}
        {#if isRollup(c)}
          {#if RollupStreet}{#key c}<RollupStreet
                chain={c}
                {picker}
                mirrored={i === 1}
                reverse={i === 0 && visible.length === 2}
                theme={options.theme}
                motion={options.motion}
              />{/key}{/if}
        {:else}
          <div class={{ headData: true, reverse: i === 0 && visible.length === 2 }}>
            {#if coins[c]}
              {@render picker(
                feeds[c]?.archive[0] ?? null,
                feeds[c]?.error ??
                  (feeds[c]?.live ? 'No estimate' : feeds[c] ? 'Blocks only' : 'Connecting…'),
              )}
              {#if c === xmr}
                {@render network(c)}
              {:else}
                {#key c}<NativeData
                    network={coins[c]}
                    feed={feeds[c]}
                    open={(target) => inspectCoin(c, target)}
                  />{/key}{/if}
            {:else}
              {@render picker(current[c], status[c])}
              {#key c}{@render network(c)}{/key}
            {/if}
          </div>
          {#if Lane}
            <div class="canvas"><Lane chain={c} mirrored={i === 1} host={modHost} /></div>
          {:else}
            <div class="canvas" {@attach (host) => mountStreet(host, i)}>
              {#if coins[c]?.symbol === 'xmr' && !lookingBack[c]}<Isabella
                  mirrored={i === 1}
                  motion={options.motion}
                />{/if}
              {#if displayOptions.theme === 'Holiday'}
                <div class={{ snow: true, still: !options.motion }} aria-hidden="true">
                  <div></div>
                  <div></div>
                  <div></div>
                </div>
              {:else if displayOptions.theme === 'Matrix'}
                <div class={{ rain: true, still: !options.motion }} aria-hidden="true">
                  {#each Array(19) as _, n}
                    <i
                      style:left={n * 5.5 + '%'}
                      style:animation-delay={-((n * 17 + i * 3) % 23) + 's'}
                      style:animation-duration={6 + (n % 5) + 's'}
                      style:top={((n * 43) % 112) - 20 + '%'}
                    >
                      {'01エ7タ4ネF2キラ53D9'.slice(n % 9)}<b>{'B7メA09ケ1F'[n % 9]}</b>
                    </i>
                  {/each}
                </div>
              {/if}
              {#if coins[c] && !feeds[c]?.archive[0]}
                <div class="waiting">{feeds[c]?.error ?? 'Connecting…'}</div>
              {:else if !coins[c] && !current[c]}
                <div class="waiting">{status[c]}</div>
              {/if}
            </div>
          {/if}
        {/if}
      </section>
    {/each}
    {#if canLink}
      <button
        class="linkKey"
        aria-pressed={options.linked}
        aria-label="Link street scrolling"
        onfocus={() => (linkFocus = true)}
        onblur={() => (linkFocus = false)}
        onclick={toggleLink}
      ></button>
      {#if linkHover || linkFocus}<span class="linkHint">
          {options.linked ? 'Unlink scrolling' : 'Link scrolling'}
        </span>{/if}
    {/if}
    {#if error}<div class="loading">{error}</div>{/if}
  </main>
  {#if minimized.length || pinKeys.size || stack.length > 1}
    <footer>
      <div bind:clientWidth={barWidth} class="tasks" role="group" aria-label="Taskbar">
        {#if watch.length || liteWatch.length || cashWatch.length || xmrWatch.length}
          {#each trackedChains as c (c)}
            <Following
              chain={c}
              ids={[...new Set(followed[c])]}
              keyFor={(id) => pinKey(c, id)}
              {minimize}
              {aliases}
              shown={layout.shown}
              {recovered}
              pool={c === xmr ? (feeds.xmr?.live?.pool ?? null) : pools[c]}
              buses={feeds[c]?.live?.projections ?? streets[c]?.projections ?? []}
              blocks={feeds[c]?.archive ?? historyByChain[c] ?? []}
              {front}
              {minimized}
              inspect={(id, b, observation) =>
                c === xmr ? lookup(c, id) : inspectPin(c, id, b, observation)}
              remove={(id) => toggle(c, id)}
              locate={(id) => locate(c, id)}
            />
          {/each}
        {/if}
        {#each tasks.filter((k) => layout.shown.has(k)) as key (key)}
          <button
            title={[
              title(key),
              aliases[key] && originalTitle(key),
              key.includes(':tx:') && views[key]?.initial,
            ]
              .filter(Boolean)
              .join(' · ')}
            class={{ parked: minimized.includes(key) }}
            aria-pressed={front === key}
            onclick={() => (front === key ? minimize(key) : raise(key))}
          >
            {#if key.startsWith('network:xmr~')}<img
                src="/art/xmr.png"
                alt=""
              />{:else if views[key]}<img src={'/art/' + views[key].chain + '.png'} alt="" />{/if}
            <span>{title(key)}</span>
          </button>
        {/each}
        {#if layout.more}<TaskMenu
            more={layout.more}
            {entries}
            activate={(key) => pickTask(key)}
            remove={(key) => pickTask(key, true)}
          />{/if}
      </div>
    </footer>
  {/if}
</div>

{#each Object.entries(views) as [key, view], order (key)}
  <FloatingWindow
    {...controlsFor(key)}
    title={title(key)}
    compact={!!view.data &&
      !['Stats', 'Blocks', 'Transactions', 'Charts', 'Overview'].includes(view.data)}
    minimized={minimized.includes(key)}
    minimize={() => minimize(key)}
    side={(visible.indexOf(view.chain) === 0) !== (key.includes(':tx:') || key.includes(':bus:'))
      ? 'left'
      : 'right'}
    inset={order % 4}
    layer={stack.indexOf(key)}
    raise={() => raise(key)}
    close={() => dismiss(key)}
  >
    {#key view}
      {#if view.data}
        {#if panels[view.chain]}{@render panels[view.chain]!(view.data, true)}
        {:else}<p class="studio">{status[view.chain] || 'Loading data…'}</p>{/if}
      {:else if view.address}
        <Address
          chain={view.chain}
          address={view.address}
          onBlock={(b) => open(view.chain, '', 'Overview', b)}
          history={historyByChain[view.chain]}
          pool={pools[view.chain]}
          visible={!minimized.includes(key)}
          followed={followed[view.chain].includes(view.address)}
          toggle={() => toggle(view.chain, view.address!)}
          inspect={(id) => lookup(view.chain, id)}
          project={() => open(view.chain, 'house:' + view.address)}
        />
      {:else if !view.block && !(view.chain === 'eth' && view.house) && !key.includes(':tx:')}
        <div class="studio">
          <h4>{names[view.chain]} · {originalTitle(key)}</h4>
          {#if key.includes(':bus:') && view.height && current[view.chain] && current[view.chain]!.height >= view.height}
            {#if view.missing}
              <p>Block data unavailable.</p>
              <button onclick={() => loadHeight(key, view, view.height!)}>Retry</button>
            {:else}
              <p role="status">Loading confirmed block…</p>
            {/if}
          {:else if view.missing && view.blockId}
            <p>This block is no longer in local storage.</p>
            <a
              href={$explorer(view.chain, 'block', view.blockId, view.height)}
              target="_blank"
              rel="noreferrer"
            >
              View block on explorer ↗
            </a>
          {:else}
            <p role="status">
              {view.blockId
                ? 'Restoring block…'
                : !current[view.chain]
                  ? status[view.chain] || 'Waiting for block…'
                  : poolStatus[view.chain] || 'Waiting for mempool data…'}
            </p>
          {/if}
        </div>
      {:else if key.includes(':tx:')}
        {const included = $derived(view.pool ? null : view.block)}
        {const index = $derived(included?.rows.findIndex((row) => row.id === view.initial) ?? -1)}
        {const slot = $derived(
          streets[view.chain]?.projections.findIndex(
            (b) => 'ids' in b && b.ids?.includes(view.initial),
          ) ?? -1,
        )}
        {const liveRow = $derived(pools[view.chain]?.rows.find((t) => t.id === view.initial))}
        <Lookup
          chain={view.chain}
          id={view.initial}
          visible={!minimized.includes(key)}
          source={view.chain === 'eth' && !source?.relay ? source?.id : undefined}
          block={included}
          position={index + 1}
          onBlock={(b) => open(view.chain, '', 'Overview', b)}
          related={(id) => lookup(view.chain, id)}
          filterBlock={included
            ? (address = '') => open(view.chain, '', address || 'Transactions', included)
            : undefined}
          observation={slot >= 0
            ? 'Pending · Block #' + (current[view.chain]!.height + slot + 1).toLocaleString()
            : pools[view.chain]?.ids.includes(view.initial)
              ? view.chain === 'eth' && liveRow
                ? 'Pending · ' + waitingLabel(liveRow)
                : 'Pending · Projection unknown'
              : view.observation}
          saved={included?.rows[index] ??
            liveRow ??
            view.pool?.rows.find((t) => t.id === view.initial) ??
            savedRow(view.chain, view.initial)}
          watch={followed[view.chain]}
          toggle={(id) => toggle(view.chain, id)}
          head={current[view.chain]?.height}
          headHash={current[view.chain]?.id}
          found={(height, hash) => remember(view.chain, view.initial, height, hash)}
          house={(venue) => open(view.chain, 'house:' + venue)}
        />
      {:else if view.house === 'directory'}
        <Directory
          pool={pools.eth}
          head={current.eth}
          following={followed.eth}
          inspect={(address) => open('eth', 'house:' + address)}
        />
      {:else if view.house && view.chain !== 'eth'}
        <ActivityHouse
          chain={view.chain}
          id={view.house}
          pool={pools[view.chain]}
          history={historyByChain[view.chain]}
          pending={(id) => pending(view.chain, id)}
          confirmed={(b, id) => open(view.chain, id, 'Transactions', b)}
        />
      {:else if view.house}
        <House
          address={view.house}
          pool={pools[view.chain]}
          history={historyByChain[view.chain]}
          pending={(id) => pending(view.chain, id)}
          confirmed={(block, id) => open(view.chain, id, 'Transactions', block)}
          follow={followed[view.chain].includes(view.house)}
          toggle={() => toggle(view.chain, view.house)}
        />
      {:else if view.pool}
        <PoolDrawer
          streetMaps={options.tileCabins && visible.includes(view.chain)
            ? streets[view.chain]?.buses
            : undefined}
          chain={view.chain}
          block={view.block!}
          pool={view.pool}
          initial={view.initial}
          trace={(id) => (tracing[key] = id)}
          highlight={key.includes(':bus:') ? (ids) => (highlights[key] = ids) : undefined}
          inspect={(id, atBlock, atPool) => pending(view.chain, id, atBlock, atPool)}
          projections={streets[view.chain]?.projections}
          latest={pools[view.chain]}
          history={historyByChain[view.chain]}
          inspectBlock={(b, id) => open(view.chain, id, 'Transactions', b)}
          watch={followed[view.chain]}
          max={options[view.chain]}
        />
      {:else}
        <Explorer
          provider={blockNames[view.chain]}
          lookup={(id) => lookup(view.chain, id)}
          chain={view.chain}
          block={view.block!}
          initialTab={view.tab}
          head={current[view.chain]?.height}
          headHash={current[view.chain]?.id}
          onBlock={(b) => open(view.chain, '', 'Overview', b)}
          inspect={(id, address) => open(view.chain, id, address ?? 'Transactions', view.block!)}
          trace={(id) => (tracing[key] = id)}
          watch={followed[view.chain]}
          toggle={(id) => toggle(view.chain, id)}
        />
      {/if}
    {/key}
  </FloatingWindow>
{/each}
{#each stack.filter((key) => key === 'mods' || key.startsWith('network:') || key.startsWith('tool:')) as key (key)}
  <FloatingWindow
    {...controlsFor(key)}
    title={title(key)}
    minimized={minimized.includes(key)}
    minimize={() => minimize(key)}
    layer={stack.indexOf(key)}
    raise={() => raise(key)}
    close={() => dismiss(key)}
  >
    {#if key === 'mods'}
      <div class="modWindow">
        <ModLibrary
          compact
          openTool={modHost.open}
          launch={modHost.launch}
          openNetwork={selectCoin}
          openData={() => {
            settingsTab = 'Data'
            raise('settings')
          }}
        />
      </div>
    {:else}
      {const n = $derived(modNetworks.find((n) => n.symbol === key.slice(8)))}
      {const adapter = $derived($running.find((m) => n && m.manifest.network?.symbol === n.symbol))}
      {const symbol = $derived(key.slice(8).split('~')[0])}
      {#if /^network:xmr~(tx|height|block)\//.test(key)}
        <MoneroRecord
          network={coins.xmr}
          feed={feeds.xmr}
          target={key.split('~')[1]}
          trace={(id) => (tracing[key] = id)}
          watch={xmrWatch}
          visible={!minimized.includes(key)}
          toggle={(id) => toggle(xmr, id)}
          open={(target) => inspectCoin(xmr, target)}
        />
      {:else if key.startsWith('network:') && coins[symbol]}
        <NativeData
          network={coins[symbol]}
          feed={feeds[symbol]}
          target={key.split('~')[1] ?? 'data/Stats'}
          open={(target) => inspectCoin(symbol, target)}
        />
      {:else if key.startsWith('tool:') && $running.some((m) => m.manifest.id === key.slice(5) && m.hooks.tool)}
        <Slot area="tool" id={key.slice(5)} />
      {:else if n && adapter?.hooks.street}
        <Slot area="street" id={adapter.manifest.id} network={n} />
      {:else if n}
        {#key n.relay + JSON.stringify(adapter?.prefs)}<NetworkBoard network={n} {adapter} />{/key}
      {:else}<div class="studio">
          This mod is inactive. <button onclick={() => raise('mods')}>Open Mods</button>
        </div>{/if}
    {/if}
  </FloatingWindow>
{/each}
{#if stack.includes('settings')}
  <FloatingWindow
    {...controlsFor('settings')}
    title={title('settings')}
    minimized={minimized.includes('settings')}
    minimize={() => minimize('settings')}
    layer={stack.indexOf('settings')}
    raise={() => raise('settings')}
    close={() => dismiss('settings')}
  >
    <div class="studio preferences">
      <div class="tabs controlTabs">
        {#each ['Display', 'Mods', 'Data'] as t}<button
            aria-pressed={settingsTab === t}
            onclick={() => (settingsTab = t)}
          >
            {t}
          </button>{/each}
      </div>
      {#if settingsTab === 'Display'}
        <div class="surfaceSheet">
          <button
            class="tourReplay"
            onclick={() => {
              dismiss('settings')
              touring = true
            }}
          >
            Replay street tour
          </button>
          <h4>Appearance and motion</h4>
          <ThemePicker theme={options.theme} bind:choice={selectedTheme} />
          <a
            href="/characters"
            target="_blank"
            rel="noreferrer"
            style="display:inline-block;color:var(--link);margin:12px 0"
          >
            Character gallery ↗
          </a>
          <label>
            <span>
              Transaction maps inside buses<small>
                Larger tiles use more gas or virtual bytes. Color shows fee rank. Hover to see the
                character.
              </small>
            </span><input type="checkbox" bind:checked={options.tileCabins} />
          </label>
          <label>
            <span>
              Always show transactions in pending blocks<small>
                Otherwise reveal them on hover or when transactions arrive
              </small>
            </span>
            {#if options.tileCabins}
              <input type="checkbox" bind:checked={options.showMaps} />
            {:else}
              <input type="checkbox" bind:checked={options.roofs} />
            {/if}
          </label>

          <label>
            <span>Transaction animation</span><input
              type="checkbox"
              bind:checked={options.motion}
            />
          </label>
          <div class="source">
            Frame limit
            <div>
              {#each [15, 30, 60] as fps}<button
                  aria-pressed={options.fps === fps}
                  onclick={() => (options.fps = fps)}
                >
                  {fps}
                </button>{/each}
            </div>
          </div>
        </div>
        <div class="surfaceSheet">
          <h4>Maximum pending blocks</h4>
          {#each chains as c}
            <label>
              <span>{names[c]} · {options[c]}</span>
              <input
                aria-label={names[c] + ' pending block limit'}
                type="range"
                min="1"
                max={c === 'eth' ? 100 : 30}
                bind:value={options[c]}
              />
            </label>
          {/each}
        </div>
      {:else if settingsTab === 'Mods'}
        <div class="surfaceSheet">
          <h4>Mods</h4>
          <p>Browse community mods or create your own with an AI agent.</p>
          <button onclick={() => raise('mods')}>Mod library ↗</button>
        </div>
        {#each $running as mod}
          {#if mod.settings || mod.hooks.settings || mod.hooks.tool || mod.hooks.app}
            <div class="surfaceSheet">
              <h4>{mod.manifest.name}</h4>
              <ModSettings id={mod.manifest.id} />
              <Slot area="settings" id={mod.manifest.id} />
              {#if mod.hooks.app}<button onclick={() => modHost.launch(mod.manifest.id)}>
                  Launch
                </button>{/if}
              {#if mod.hooks.tool}<button onclick={() => modHost.open(mod.manifest.id)}>
                  Open tool
                </button>{/if}
            </div>
          {/if}
        {/each}
      {:else}
        <div class="surfaceSheet">
          <h4>Block explorer</h4>
          <div class="sources" role="group" aria-label="Block explorer">
            <button aria-pressed={$useTxStreet} onclick={() => chooseExplorer(true)}>
              TxStreet
            </button>
            <button aria-pressed={!$useTxStreet} onclick={() => chooseExplorer(false)}>
              Third-party
            </button>
          </div>
          <p>
            Explorer and share links open {$useTxStreet
              ? 'TxStreet pages'
              : 'Etherscan, mempool.space, Litecoin Space, BCH Explorer or XMRChain'}. Street
            windows stay in place.
          </p>
        </div>
        <div class="surfaceSheet">
          <h4>Network feeds</h4>
          {#each chains as c}
            <div class="feed">
              <img src={'/art/' + c + '.png'} alt="" />
              <div>
                <b>{names[c]}</b> · {c === 'eth'
                  ? (source?.name ?? 'Blocks only')
                  : cityFeeds[c]
                    ? 'TxCity · limited'
                    : blockNames[c]}
                <p>
                  {#if !visible.includes(c) && !Object.values(views).some((v) => v.chain === c) && !followed[c].length}Inactive
                  {:else}{status[c] || 'Following blocks'} · {pools[c]
                      ? pools[c]!.stream
                        ? 'Streaming'
                        : 'Snapshot'
                      : poolStatus[c]}{/if}
                </p>
                {#if pools[c]}<small>
                    {pools[c]!.ids.length.toLocaleString()} pending
                    {#if pools[c]!.coverageLimit}
                      · limited to {pools[c]!.coverageLimit!.toLocaleString()}
                    {:else if c === 'eth'}
                      · {pools[c]!.queued?.toLocaleString() ?? 'Unknown'} queued{/if}
                  </small>{/if}
                {#if c === 'eth'}
                  <div class="sourceLabel">Mempool source</div>
                  <div class="sources" role="group" aria-label="Ethereum mempool source">
                    {#each sources as provider (provider.id)}
                      <button
                        aria-pressed={source?.id === provider.id}
                        onclick={() => {
                          if (source?.id !== provider.id) selectSource(provider)
                        }}
                      >
                        {provider.name}
                      </button>
                    {/each}
                  </div>
                  <p>
                    {#if source?.relay}
                      Community feed · {source.relay}. Only the pending pool uses this relay.
                    {:else if comparisonSupported && source?.id === 'publicnode'}
                      TxStreet combines PublicNode arrivals with pending snapshots from PublicNode
                      and Tatum when available. {#if earlyCity}TxCity supplements early arrivals.
                        Its values are approximate until an exact record arrives.{/if} Senders are checked
                      against Ethereum blocks and account nonces.
                    {:else if source?.id === 'txcity'}
                      TxCity’s live ETH feed shows up to 3,000 verified candidates. Coverage builds
                      as accounts are checked. Transfer values are rounded until lookup.
                    {/if}
                    Checks every {(source?.pollMs ?? 0) / 1000}s. Blocks and gas estimates come from {blockNames.eth}.
                  </p>
                  {#if comparisonSupported && source?.id === 'publicnode' && pools.eth?.stream}
                    <PoolComparison />
                  {/if}
                  {#if discoveryError}<p>{discoveryError}</p>{/if}
                {:else}
                  {@render cityPicker(c, names[c], blockNames[c])}
                {/if}
              </div>
            </div>
          {/each}
          <div class="feed">
            <img src="/art/xmr.png" alt="" />
            <div>
              <b>Monero</b> · {cityFeeds.xmr ? 'TxCity · limited' : 'TxStreet relay'}
              <p>
                {feeds.xmr?.error ??
                  (feeds.xmr?.live
                    ? feeds.xmr.live.pool.stream &&
                      feeds.xmr.stats?.['Pending source'] === 'ZeroMQ + RPC'
                      ? 'Streaming · ZeroMQ + RPC'
                      : cityFeeds.xmr
                        ? 'TxCity snapshot'
                        : 'RPC snapshot'
                    : feeds.xmr
                      ? 'Blocks only'
                      : visible.includes(xmr)
                        ? 'Connecting…'
                        : 'Inactive')}
              </p>
              {#if feeds.xmr?.live}<small>
                  {feeds.xmr.live.pool.ids.length.toLocaleString()} pending
                </small>{/if}
              {@render cityPicker('xmr', 'Monero', 'TxStreet relay')}
            </div>
          </div>
          <p>
            Pending counts reflect each provider’s view. Queued transactions are excluded from block
            projections. If the inventory is unavailable, the street shows blocks only.
          </p>
        </div>
        <div class="surfaceSheet">
          <h4>Ethereum labels</h4>
          <p>
            {Object.keys($registry).length.toLocaleString()} addresses · TxStreet, Uniswap and observed
            contracts. Names and interfaces reported by contracts are unverified. Counts cover direct
            calls only.
          </p>
        </div>
      {/if}
      <button class="done" onclick={() => dismiss('settings')}>Done</button>
    </div>
  </FloatingWindow>
{/if}

{#snippet cityPicker(coin: string, title: string, primary: string)}
  <div class="sourceLabel">Mempool source</div>
  <div class="sources" role="group" aria-label={title + ' mempool source'}>
    <button aria-pressed={!cityFeeds[coin]} onclick={() => chooseCity(coin, false)}>
      {primary}
    </button>
    <button aria-pressed={!!cityFeeds[coin]} onclick={() => chooseCity(coin, true)}>
      TxCity · limited
    </button>
  </div>
  {#if cityFeeds[coin]}<p>
      TxCity’s pending list may be incomplete. Checks every 10.5s.
      {#if coin !== 'xmr'}Values and fee rates are rounded. Project labels may be missing.{/if}
      Blocks and lookups stay on {primary}.
    </p>{/if}
{/snippet}
