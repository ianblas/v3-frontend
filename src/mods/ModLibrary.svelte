<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import {
    official,
    suspended,
    safeMode,
    isFeatured,
    library,
    activeMods,
    warning,
    install,
    disable,
    pause,
    saveRepo,
  } from './store'
  import { inspectReply } from './browser/host'
  import { changes } from './services.mjs'
  import { parseCatalog, collisions, slots, maxBytes } from './manifest.mjs'
  import { loadCatalog, catalogURL } from './repository.mjs'
  import { download } from './author'
  import { assistants, codePrompt, launchURL, repairPrompt } from './prompts.mjs'
  import Preview from './Preview.svelte'
  import { native, preferences } from './native'
  import ModSettings from './ModSettings.svelte'
  import type { Item, Mod } from './types'
  let {
    compact = false,
    openNetwork,
    openData,
    openTool,
    launch,
  }: {
    launch?: (id: string) => void
    openTool?: (id: string) => void
    compact?: boolean
    openNetwork?: (symbol: string) => void
    openData?: () => void
  } = $props()
  type Tab = 'Discover' | 'Installed' | 'Create'
  let tab = $state<Tab>(
    location.pathname === '/mods' && new URLSearchParams(location.search).get('tab') === 'create'
      ? 'Create'
      : 'Discover',
  )
  let codeBase = $state('')
  let reply = $state('')
  let reviewing = $state(false)
  let repair = $state('')
  let repairBox = $state<HTMLTextAreaElement>()
  let repairCopied = $state(false)
  let converted = $state(false)
  async function copyRepair() {
    try {
      await navigator.clipboard.writeText(repair)
      repairCopied = true
    } catch {
      repairBox?.focus()
      repairBox?.select()
    }
  }
  let enabledPaste = $state(false)
  let replyBox = $state<HTMLTextAreaElement>()
  let checking: AbortController | undefined
  function cancelReview() {
    checking?.abort()
    checking = undefined
    reviewing = false
  }
  onDestroy(cancelReview)
  async function inspect() {
    reset()
    const job = new AbortController()
    checking = job
    reviewing = true
    try {
      const result = await inspectReply(reply, job.signal)
      if (!job.signal.aborted) {
        await enable(result.mod, 'paste')
        converted = result.converted
      }
    } catch (e) {
      if (!job.signal.aborted) {
        fail(e)
        repair = repairPrompt(error)
      }
    } finally {
      if (checking === job) cancelReview()
    }
  }
  async function editSource(m: Mod) {
    change('Create')
    codeBase = ''
    reply = m.source ?? ''
    await tick()
    replyBox?.focus()
  }
  let ideaInput = $state<HTMLTextAreaElement>()
  let result = $state<HTMLDivElement>()
  let adding = $state(false),
    input = $state(''),
    loading = $state(false)
  let origin = $state(''),
    loaded = $state.raw<Mod[]>([]),
    drafts = $state.raw<Mod[]>([])
  let error = $state(''),
    message = $state(''),
    idea = $state('')
  let pending = $state.raw<Item>()
  let fallback = $state('')
  let picker = $state<HTMLInputElement>()
  let promptField = $state<HTMLTextAreaElement>()
  let review = $state<HTMLDivElement>()
  let controller: AbortController | undefined
  const prompt = $derived(codePrompt(idea, codeBase))
  const previous = $derived($library.installed.find((x) => x.mod.id === pending?.mod.id))
  const clashes = $derived(pending ? collisions($library.installed, pending.mod) : [])
  const enabled = $derived($library.installed.filter((row) => row.enabled).map((row) => row.mod))
  const plan = $derived.by(() => {
    if (!pending) return
    const mod = pending.mod
    const replacing = new Set([mod.id, ...clashes.map((c: { id: string }) => c.id)])
    return changes(enabled, [...enabled.filter((m) => !replacing.has(m.id)), mod])
  })
  const blocked = $derived(pending ? plan?.missing.get(pending.mod.id) : undefined)
  const lookup = (id: string) => $library.installed.find((x) => x.mod.id === id)
  const from = (s: string) =>
    s === 'bundled'
      ? 'Official catalog'
      : s === 'paste'
        ? 'Browser extension'
        : s === 'local'
          ? 'This device'
          : s
  const same = (a: Mod, b: Mod) => JSON.stringify(a) === JSON.stringify(b)
  const picked = $derived($library.installed.filter((x) => x.enabled).length)
  function cancelLoad() {
    controller?.abort()
    controller = undefined
    loading = false
  }
  onDestroy(cancelLoad)
  function reset() {
    cancelReview()
    enabledPaste = repairCopied = converted = false
    message = error = repair = fallback = ''
    pending = undefined
  }
  function change(t: Tab) {
    cancelLoad()
    reset()
    tab = t
    adding = false
    drafts = []
  }
  function fail(e: unknown) {
    message = ''
    error = e instanceof Error ? e.message : 'Could not read mod.'
  }
  async function fetchRepo(repo: string) {
    reset()
    cancelLoad()
    const stop = new AbortController()
    controller = stop
    loading = true
    input = repo.trim()
    loaded = []
    drafts = []
    origin = ''
    try {
      const entries = await loadCatalog(input, stop.signal)
      if (stop.signal.aborted) return
      saveRepo(input)
      origin = input
      if (!entries.length) throw Error('This repository has no mods yet.')
      loaded = entries
      message =
        'Loaded ' +
        entries.length +
        ' mod' +
        (entries.length === 1 ? '' : 's') +
        '. Review before installing.'
    } catch (e) {
      if (!stop.signal.aborted)
        fail(
          e instanceof TypeError
            ? new Error('Check the public URL, txstreet.json and cross-origin access.')
            : e,
        )
    } finally {
      if (controller === stop) loading = false
    }
  }
  async function file(e: Event) {
    const node = e.currentTarget as HTMLInputElement
    const f = node.files?.[0]
    node.value = ''
    if (!f) return
    try {
      if (f.size > maxBytes) throw Error('File exceeds 256 KB.')
      cancelLoad()
      reset()
      drafts = []
      loaded = []
      origin = ''
      const entries = parseCatalog(await f.text())
      if (!entries.length) throw Error('This catalog is empty.')
      drafts = entries
      await tick()
      result?.scrollIntoView({ block: 'nearest' })
    } catch (e) {
      fail(e)
    }
  }
  async function codeRemix(m: Mod) {
    change('Create')
    codeBase = m.id
    idea = ''
    await tick()
    ideaInput?.focus()
  }
  async function copy(assistant?: (typeof assistants)[number]) {
    const text = prompt
    reset()
    const url = assistant && launchURL(assistant, text)
    const copied = navigator.clipboard?.writeText(text)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    try {
      if (!copied) throw Error()
      await copied
      message = !assistant
        ? 'Prompt copied. Paste it into your coding agent.'
        : url === assistant.url
          ? 'Paste the copied prompt into ' + assistant.name + '.'
          : 'Prompt copied as well. Paste it if the chat opens empty.'
    } catch {
      fallback = text
      await tick()
      promptField?.select()
    }
  }
  async function enable(m: Mod, source: string) {
    reset()
    const item = { mod: m, origin: source, enabled: true }
    const old = lookup(m.id)
    if (source !== 'bundled' && official.some((x) => x.id === m.id)) {
      error = 'This ID belongs to an official mod. Remix it with a different ID.'
      return
    }
    if (old && old.origin !== source) {
      error = 'Another source owns this ID. Remove its installation or change the new ID first.'
      return
    }
    if (
      m.code ||
      source !== 'bundled' ||
      m.network ||
      m.provider ||
      collisions($library.installed, m).length
    ) {
      pending = item
      await tick()
      review?.focus()
      review?.scrollIntoView({ block: 'nearest' })
    } else confirmItem(item)
  }
  function confirmItem(item: Item) {
    try {
      install(
        item,
        clashes.map((c: { id: string }) => c.id),
      )
      message =
        item.mod.name + ($library.paused ? ' enabled. Resume mods to see changes.' : ' enabled.')
      enabledPaste = !!item.mod.source
      pending = undefined
    } catch (e) {
      fail(e)
    }
  }
</script>

<div class={{ library: true, compact }}>
  <div class="heading">
    {#if compact}<a href="/mods" target="_blank" rel="noreferrer">Full library ↗</a>{:else}<h1>
        Mod library
      </h1>{/if}
    {#if picked}<button class="quiet" onclick={pause}>
        {$library.paused ? 'Resume mods' : 'Pause all'}
      </button>{/if}
    <button
      class="outline"
      aria-expanded={adding}
      onclick={() => {
        const open = !adding
        change('Discover')
        adding = open
      }}
    >
      + Add repo
    </button>
  </div>
  <div class="community">
    <a href="https://github.com/txstreet/v3-frontend" target="_blank" rel="noreferrer">
      Frontend ↗
    </a>
    <a href="https://github.com/txstreet/v3-mods" target="_blank" rel="noreferrer">Mods repo ↗</a>
    <a href="https://github.com/orgs/txstreet/repositories" target="_blank" rel="noreferrer">
      GitHub repositories ↗
    </a>
    <a href="https://t.me/txstreetdevs" target="_blank" rel="noreferrer">Developer Telegram ↗</a>
  </div>
  <div class="sections">
    {#each ['Discover', 'Installed', 'Create'] as t}
      <button
        aria-label={t === 'Installed' ? 'Installed ' + $library.installed.length : t}
        aria-pressed={tab === t}
        onclick={() => change(t as Tab)}
      >
        {t}{#if t === 'Installed'}
          <span>{$library.installed.length}</span>{/if}
      </button>
    {/each}
  </div>
  {#if safeMode}<div class="notice">
      Safe mode · Mods are inactive on this page. <a href="/mods">Exit safe mode</a>
    </div>{/if}
  {#each Array.from($suspended) as [id, missing]}<div class="notice">
      {id} suspended · Requires {missing.join(', ')}
    </div>{/each}
  {#if $warning}<div class="notice">{$warning}</div>{/if}
  {#if $library.paused}<div class="notice">Mods are paused. Your choices are saved.</div>{/if}
  {#if tab === 'Discover' && (adding || $library.repos.length)}
    <div class="box repositories">
      <h3>Personal repositories</h3>
      {#if adding}
        <p>
          Load a public GitHub repository with a root txstreet.json, or paste a direct JSON URL. No
          submission required.
        </p>
        <form
          onsubmit={(e) => {
            e.preventDefault()
            void fetchRepo(input)
          }}
        >
          <input
            aria-label="Repository"
            placeholder="owner/repo or https://…"
            bind:value={input}
            disabled={loading}
            required
          />
          <button class="primary" disabled={!input.trim() || loading}>
            {loading ? 'Loading…' : 'Load repo'}
          </button>
        </form>
        <p>
          <button class="quiet" disabled={loading} onclick={() => picker?.click()}>
            Open saved catalog
          </button>
          <input
            type="file"
            hidden
            accept=".json,application/json"
            bind:this={picker}
            onchange={file}
          />
          Only the catalog is fetched. Installed versions stay pinned until you review an update.
        </p>
      {/if}
      {#each $library.repos as r}
        <div class="repo">
          <b>{r}</b><button disabled={loading} onclick={() => fetchRepo(r)}>Load</button>
          <button
            class="quiet"
            onclick={() => {
              cancelLoad()
              saveRepo(r, true)
              if (origin === r) {
                origin = ''
                loaded = []
              }
              reset()
            }}
          >
            Forget
          </button>
        </div>
      {/each}
      {#if $library.repos.length}<p>Forgetting a repository keeps its installed mods.</p>{/if}
    </div>
  {/if}
  {#if tab === 'Create'}
    <div class="box creator">
      <div class="section">
        <h3>1. What should your mod do?</h3>
        <a href="/AGENTS.md" target="_blank" rel="noreferrer">Creator guide ↗</a>
      </div>
      <p>
        Describe your idea. The prompt includes a working example and everything your agent needs to
        get started.
      </p>
      {#if codeBase}<p>
          Remixing <b>{codeBase}</b>
          <button
            class="quiet"
            onclick={() => {
              reset()
              codeBase = ''
            }}
          >
            Clear source
          </button>
        </p>{/if}
      <textarea
        aria-label="Mod idea"
        rows="3"
        bind:this={ideaInput}
        bind:value={idea}
        placeholder="Describe what should happen, when it happens and what you want to see."
        oninput={() => reset()}></textarea>
      <div class="actions launchers">
        <button class="primary" disabled={!idea.trim()} onclick={() => copy()}>
          Copy agent prompt
        </button>
        {#each assistants as assistant}
          <button disabled={!idea.trim()} onclick={() => copy(assistant)}>
            {assistant.name} ↗
          </button>
        {/each}
      </div>
      <p>
        Use the prompt in Codex, Cursor or Claude Code. ChatGPT and Claude may receive it in the URL
        and submit it automatically. Gemini and long prompts use copy and paste. Leave out private
        information.
      </p>
      {#if idea.trim() || fallback}<details open={!!fallback}>
          <summary>{fallback ? 'Copy manually' : 'Preview prompt'}</summary>
          <textarea
            rows="7"
            aria-label="Agent prompt"
            readonly
            bind:this={promptField}
            value={fallback || prompt}></textarea>
        </details>{/if}
    </div>
    <div class="box creator">
      <h3>2. Paste the agent’s reply</h3>
      <p>
        Paste the whole reply or just the code. Review the result before enabling it. This page runs
        self-contained TypeScript scene layers. Other hooks require a frontend build.
      </p>
      <textarea
        class="source"
        rows="7"
        spellcheck="false"
        aria-label="Agent reply"
        bind:this={replyBox}
        bind:value={reply}
        placeholder="Paste a reply containing one index.ts module…"
        oninput={reset}></textarea>
      <div class="actions">
        <button class="primary" disabled={reviewing || !reply.trim()} onclick={inspect}>
          {reviewing ? 'Checking extension…' : 'Review extension'}
        </button>
        {#if reply}<button
            class="quiet"
            onclick={() => {
              reset()
              reply = ''
            }}
          >
            Clear
          </button>{/if}
      </div>
    </div>
  {/if}
  {#if error}<div role="alert" class="notice bad">{error}</div>{/if}
  {#if repair}
    <div class="box">
      <button class="primary" onclick={copyRepair}>
        {repairCopied ? 'Copied' : 'Copy fix request'}
      </button>
      <p>Send this to the same agent, then paste its corrected reply above.</p>
      <details open>
        <summary>Fix request</summary>
        <textarea
          readonly
          aria-label="Repair prompt"
          bind:this={repairBox}
          rows="5"
          value={repair}
          onfocus={(e) => e.currentTarget.select()}></textarea>
      </details>
    </div>
  {/if}
  {#if message}<div role="status" class="notice">{message}</div>{/if}
  {#if enabledPaste}
    <div class="actions">
      {#if !compact && !safeMode && !$library.paused}<a class="cta" href="/v/eth-btc">
          Open street ↗
        </a>{/if}
      <button onclick={() => change('Installed')}>Manage installed mods</button>
    </div>
  {/if}
  {#if pending}
    <div class="box review" tabindex="-1" bind:this={review}>
      <h3>
        {previous && !same(previous.mod, pending.mod) ? 'Replace' : 'Enable'}
        {pending.mod.name}?
      </h3>
      <p>{from(pending.origin)} · v{pending.mod.version} · {pending.mod.id}</p>
      {#if previous && !same(previous.mod, pending.mod)}<p>
          This replaces your installed version {previous.mod.version}.
        </p>{/if}
      {#each clashes as c}<p>
          <strong>{c.name}</strong> will be disabled due to {c.effects.join(', ')}.
        </p>{/each}
      {#each pending.mod.provides ?? [] as key}<p>
          <b>{key.startsWith('txstreet.') ? 'Replaces core service' : 'Provides'}</b>
          {key}
        </p>{/each}
      {#each pending.mod.requires ?? [] as key}<p>Requires {key}</p>{/each}
      {#each pending.mod.exclusive ?? [] as key}<p>Exclusive access to <b>{key}</b></p>{/each}
      {#if blocked}<p role="alert">
          <strong>Missing dependencies</strong> · {blocked.join(', ')}. Enable a compatible provider
          first.
        </p>{/if}
      {#each plan?.lost ?? [] as lost}<p>
          <strong>{lost.name}</strong> will pause until {lost.missing.join(', ')} returns.
        </p>{/each}
      {#each plan?.resumed ?? [] as name}<p>{name} will resume.</p>{/each}
      {#each plan?.fallbacks ?? [] as f}<p>
          {f.name} will run without the optional service {f.service}.
        </p>{/each}
      {#each plan?.warnings ?? [] as note}<p>{note}</p>{/each}
      {#if pending.mod.source}
        <p>{pending.mod.description}</p>
        {#if converted}<p>
            Converted an older reply to TypeScript. You can review the generated source below.
          </p>{/if}
        <p>
          This extension runs in an isolated worker. It can draw over the street and temporarily
          hide transaction sprites. Its source and settings are saved on this device.
        </p>
        <details>
          <summary>Review TypeScript source</summary>
          <pre>{pending.mod.source}</pre>
        </details>
      {:else if pending.mod.code}
        <p>
          This TypeScript mod ships with this build and runs with the app’s permissions. It uses {pending.mod.code.join(
            ', ',
          )}.
        </p>
        {#each native.get(pending.mod.id)?.hosts ?? [] as host}<p>External host · {host}</p>{/each}
      {/if}
      {#if pending.mod.provider}<p>
          Choosing this Ethereum source in Settings sends pool requests to <b>
            {pending.mod.provider.relay}
          </b>
          every {pending.mod.provider.pollMs / 1000}s.
        </p>{/if}
      {#if pending.mod.network}<p>
          Opening {pending.mod.network.name} sends block requests to
          <b>{pending.mod.network.relay}</b>.
        </p>{/if}
      {#if pending.mod.network || pending.mod.provider}<p>
          Only use relays you trust. Their operators see your IP address and supply the displayed
          data.
        </p>{/if}
      <div class="actions">
        <button
          class="primary"
          disabled={!!blocked}
          onclick={() => pending && confirmItem(pending)}
        >
          {clashes.length ? 'Disable conflicts and enable' : 'Confirm & enable'}
        </button>
        <button onclick={reset}>Cancel</button>
      </div>
    </div>
  {/if}
  {#snippet card(m: Mod, source: string)}
    {const current = $derived(lookup(m.id))}
    {const installed = $derived(current && current.origin === source && same(current.mod, m))}
    {const active = $derived(installed && current?.enabled)}
    {const extension = $derived(native.get(m.id))}
    {const affected = $derived(
      active && m.provides?.length
        ? changes(
            enabled,
            enabled.filter((row) => row.id !== m.id),
          )
        : undefined,
    )}
    {const Cover = $derived(extension?.hooks.preview)}
    <div class={{ box: true, card: true, visual: !!m.visual || !!Cover }}>
      {#if extension && Cover}<Cover
          prefs={preferences(extension, $library.settings[m.id])}
        />{:else if m.visual}<Preview v={m.visual} />{/if}
      <div class="info">
        <div class="meta">
          {#if source === 'bundled' && isFeatured(m.id)}<span class="featured">
              ★ Featured
            </span>{/if}
          <span>
            {extension?.hooks.theme
              ? 'Theme'
              : extension || m.source
                ? 'Code mod'
                : m.network
                  ? 'Network'
                  : m.provider
                    ? 'Data source'
                    : m.visual?.companion
                      ? 'Companion'
                      : 'Visual'}
          </span>
          {#if active}<span class="enabled">
              {$suspended.has(m.id)
                ? 'Suspended'
                : $library.paused || safeMode
                  ? 'Paused'
                  : 'Enabled'}
            </span>{/if}
        </div>
        <h2>{m.name}</h2>
        <div class="by">{m.author} · v{m.version}</div>
        <p>{m.description}</p>
        {#each affected?.lost ?? [] as dependent}<p>
            Disabling this mod will pause <b>{dependent.name}</b>.
          </p>{/each}
        {#each affected?.fallbacks ?? [] as f}<p>
            Disabling this mod removes {f.service} from {f.name}.
          </p>{/each}
        {#if m.visual}<div class="coins">
            {#each m.visual.chains as chain}<span>
                <img alt="" src={'/art/' + chain + '.png'} />{chain.toUpperCase()}
              </span>{/each}
          </div>{/if}
        {#if m.network}<p>
            {m.network.name} · {m.network.symbol.toUpperCase()} · {m.network.relay}
          </p>{/if}
        {#if m.provider}<p>Ethereum mempool · {m.provider.relay}</p>{/if}
        <div class="actions">
          {#if active}
            <button
              onclick={() => {
                reset()
                disable(m.id)
              }}
            >
              Disable
            </button>
            {#if !$library.paused && !safeMode && !$suspended.has(m.id)}
              {#if extension?.hooks.app && launch}<button
                  class="primary"
                  onclick={() => launch(m.id)}
                >
                  Launch
                </button>{/if}
              {#if extension?.hooks.tool && openTool}<button onclick={() => openTool?.(m.id)}>
                  Open tool
                </button>{/if}
              {#if m.network && openNetwork}<button
                  class="primary"
                  onclick={() => m.network && openNetwork?.(m.network.symbol)}
                >
                  Open network
                </button>
              {:else if m.provider && openData}<button class="primary" onclick={openData}>
                  Choose source
                </button>
              {:else if !compact}<a class="cta" href="/v/eth-btc">Open street ↗</a>{/if}
            {/if}
          {:else}
            <button class="primary" onclick={() => enable(m, source)}>
              {installed ? 'Enable' : current ? 'Review changes' : 'Install & enable'}
            </button>
          {/if}
          {#if m.source}<button onclick={() => editSource(m)}>Edit source</button>{/if}
          {#if tab === 'Installed'}<button
              class="quiet"
              onclick={() => {
                reset()
                disable(m.id, true)
              }}
            >
              Remove
            </button>
          {:else if extension}<button class="quiet" onclick={() => codeRemix(m)}>
              Remix with AI
            </button>{/if}
          {#if m.website}<a href={m.website} rel="noopener noreferrer" target="_blank">
              Project site ↗
            </a>{/if}
        </div>
        {#if active && !$library.paused && !safeMode && !$suspended.has(m.id) && (extension || m.source)}<ModSettings
            id={m.id}
          />{/if}
        {#if active && m.network}<p>
            Open the coin menu and choose {m.network.name} under Mod networks.
          </p>{/if}
        {#if active && m.provider}<p>Select this source under Settings → Data → Ethereum.</p>{/if}
      </div>
      <details>
        <summary>Details & source</summary>
        <p>
          {from(source)} · {m.id}{#if m.visual}
            · {slots.filter((k) => Object.hasOwn(m.visual!, k)).join(', ')}{/if}
        </p>
        {#if m.visual}<p>
            Applied after built-in styles and before quick rules. Hover and follow highlights take
            priority. Matrix controls its own tint.
          </p>{/if}
        {#if m.source}<p>TypeScript · Isolated worker</p>
        {:else if extension}<p>TypeScript · extensions/{m.id}/index.ts · {m.code?.join(', ')}</p>
          {#each extension.hosts ?? [] as host}<p>External host · {host}</p>{/each}
        {:else}
          <div class="actions">
            <button onclick={() => download(m)}>Export mod</button><button
              onclick={() => download(m, true)}
            >
              Export repo
            </button>
          </div>
        {/if}
        <pre>{m.source ?? JSON.stringify(m, null, 2)}</pre>
      </details>
    </div>
  {/snippet}
  {#if tab === 'Discover'}
    {#if drafts.length}
      <div bind:this={result} class="draft">
        {#each drafts as mod}{@render card(mod, 'local')}{/each}
      </div>
    {/if}
    {#if origin}
      <div class="section">
        <h3>{origin}</h3>
        <a href={catalogURL(origin)} target="_blank" rel="noreferrer">JSON ↗</a>
      </div>
      {#each loaded as mod}{@render card(mod, origin)}{/each}
    {/if}
    <div class="section">
      <h3>Official catalog</h3>
      <small>Curated by TxStreet</small>
    </div>
    {#each official as mod}{@render card(mod, 'bundled')}{/each}
    <div class="box invite">
      <div>
        <h3>Have an idea for the street?</h3>
        <p>Build a game, design a theme or add a live data feed.</p>
      </div>
      <button onclick={() => change('Create')}>Create a mod →</button>
    </div>
  {:else if tab === 'Installed'}
    <div class="section">
      <h3>On this device</h3>
      <small>{$activeMods.length} active</small>
    </div>
    {#each $library.installed as item}{@render card(item.mod, item.origin)}
    {:else}<div class="box">
        <p>Your installed mods will appear here.</p>
        <button onclick={() => change('Discover')}>Browse mods</button>
      </div>{/each}
  {/if}
</div>

<style>
  .community {
    display: flex;
    gap: 6px 20px;
    align-items: center;
    flex-wrap: wrap;
    margin: 8px 0 18px;
  }
  .community a {
    color: var(--link);
    font-size: 14px;
    text-decoration: none;
  }
  .community a:hover {
    text-decoration: underline;
  }

  .creator textarea {
    margin-top: 14px;
    color: var(--ink);
  }
  .creator .source {
    font:
      13px/1.55 ui-monospace,
      monospace;
  }
  .creator .launchers {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--rule);
  }
  .creator .launchers button {
    flex: 1 0 auto;
  }
  .creator p {
    font-size: 13px;
  }
  .draft {
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  .library {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 16px;
    font-size: 14px;
    line-height: 1.5;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .heading,
  .sections,
  .section,
  .actions,
  .invite,
  .repo,
  .meta,
  .coins,
  form {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .section,
  .invite,
  .heading {
    justify-content: space-between;
  }
  .heading > :first-child,
  .repo b {
    margin-right: auto;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
  }
  h1 {
    font-size: 30px;
    letter-spacing: -0.8px;
  }
  h2 {
    line-height: 1.15;
    font-size: 27px;
    letter-spacing: -0.65px;
  }
  h3 {
    font-size: 16px;
    letter-spacing: -0.25px;
  }
  p,
  .by,
  small {
    color: var(--muted);
  }
  p {
    margin: 8px 0 12px;
    line-height: 1.55;
  }
  a {
    color: var(--link);
    text-decoration: none;
    font-weight: 600;
    font-size: 13px;
  }
  a:hover {
    text-decoration: underline;
  }
  button,
  .cta {
    display: inline-block;
    cursor: pointer;
    color: var(--ink);
    font: 600 13px/1.45 system-ui;
    border-radius: 8px;
    padding: 9px 14px;
  }
  button.primary,
  .cta {
    background: var(--primary);
    color: var(--on-primary);
  }
  .primary:hover,
  .cta:hover {
    background: var(--primary-hover);
    text-decoration: none;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  button.quiet {
    background: transparent;
    color: var(--link);
    padding-inline: 6px;
  }
  .quiet:hover {
    background: var(--subtle);
  }
  .outline {
    border: 1px solid var(--edge);
    background: var(--paper);
  }
  .sections {
    border-bottom: 1px solid var(--rule);
    gap: 24px;
    margin-bottom: 4px;
  }
  .sections button {
    border-radius: 0;
    background: transparent;
    padding: 10px 0;
    border-bottom: 3px solid transparent;
    color: var(--muted);
    margin-bottom: -1px;
    font-size: 14px;
  }
  .sections button[aria-pressed='true'],
  .sections button:hover {
    color: var(--primary);
    border-color: currentColor;
  }
  .sections span {
    margin-left: 5px;
    font-size: 11px;
    background: var(--subtle);
    border-radius: 6px;
    padding: 2px 6px;
  }
  .box,
  .notice {
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 14px;
    padding: 22px;
    box-shadow: var(--card-shadow);
  }
  .bad {
    background: var(--bad-bg);
    color: var(--bad);
  }
  .notice:not(.bad) {
    background: var(--good-bg);
    color: var(--good);
  }
  .notice {
    padding: 10px 14px;
    font-size: 13px;
  }
  .box.review {
    border-color: var(--warn);
    outline: none;
  }
  .review strong {
    color: var(--warn);
  }
  .card {
    display: grid;
    align-items: center;
    gap: 20px;
    min-width: 0;
  }
  .card.visual {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    column-gap: 30px;
  }
  .section {
    margin: 6px 0 -4px;
  }
  .section small,
  .by {
    font-size: 13px;
  }
  .by {
    margin-top: 4px;
  }
  .meta {
    font-size: 12px;
    color: var(--muted);
    font-weight: 600;
    margin-bottom: 12px;
  }
  .meta span {
    background: var(--subtle);
    border-radius: 6px;
    padding: 3px 8px;
  }
  .meta .featured {
    color: var(--warn);
    background: var(--warn-bg);
  }
  .meta .enabled {
    color: var(--good);
    background: var(--good-bg);
  }
  .coins {
    gap: 16px;
    margin-bottom: 20px;
  }
  .coins span {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
  }
  .coins img {
    width: 19px;
    height: 19px;
    object-fit: contain;
  }
  details {
    grid-column: 1/-1;
    color: var(--muted);
    font-size: 13px;
    min-width: 0;
  }
  .card details {
    border-top: 1px solid var(--rule);
    padding-top: 13px;
    margin-bottom: -5px;
  }
  summary {
    cursor: pointer;
    font-weight: 550;
    width: fit-content;
  }
  summary:hover {
    color: var(--link);
  }
  pre {
    font:
      12px/1.55 ui-monospace,
      monospace;
  }
  pre {
    border-radius: 8px;
    padding: 12px;
    background: var(--page);
    white-space: pre-wrap;
    max-height: 280px;
    overflow: auto;
  }
  .invite p,
  .repositories p:last-child {
    margin: 4px 0 0;
  }
  input,
  textarea {
    width: 100%;
    min-width: 0;
    border-radius: 8px;
    border: 1px solid var(--edge);
    padding: 10px;
    background: var(--page);
    font: 14px/1.5 system-ui;
  }
  textarea {
    margin-bottom: 8px;
    resize: vertical;
    display: block;
  }
  form input {
    flex: 1 1 150px;
  }
  .repo {
    margin-top: 6px;
    font-size: 13px;
  }
  .repo b {
    flex: 1 1 120px;
  }
  @container (max-width:700px) {
    .card.visual {
      grid-template-columns: minmax(0, 1fr);
    }
    .box {
      padding: 14px;
      border-radius: 11px;
    }
    .card {
      gap: 14px;
    }
    .info p,
    .box p {
      font-size: 13px;
    }
    .coins {
      margin-bottom: 12px;
    }
    h1,
    h2 {
      font-size: 23px;
    }
    .sections {
      gap: 16px;
    }
    .heading,
    .actions {
      gap: 6px;
    }
    .meta {
      margin-bottom: 9px;
      gap: 6px;
    }
    .meta span {
      font-size: 11px;
    }
    .heading button,
    .actions button {
      padding: 8px 10px;
    }
    .sections button {
      font-size: 13px;
    }
    .section h3,
    h3 {
      font-size: 15px;
    }
    .section small {
      font-size: 12px;
    }
    .card details {
      padding-top: 10px;
      margin-bottom: 0;
    }
  }
  .compact {
    gap: 12px;
  }
</style>
