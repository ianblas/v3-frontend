<script lang="ts">
  import AppearanceToggle from './AppearanceToggle.svelte'
  import { logo } from './appearance'
  import { onMount } from 'svelte'
  import { traits, paintPassenger, drawPassenger, styles, species } from './passengerV3.mjs'
  import { outfits, extras, finishes } from './passengerV3.mjs'
  import { guestExample } from '../characters/examples.mjs'
  const count = styles.length,
    variants = finishes.length * 4
  const groups = ['People', 'Rare', 'Mix']
  let tab = $state(location.hash === '#rare' ? 'Rare' : 'People'),
    pose = $state(0),
    matrix = $state(false),
    roll = $state(0),
    chance = $state(1)
  let query = $state(''),
    id = $state(''),
    input = $state(''),
    bench = $state(''),
    running = $state(false)
  let ids = $state.raw<string[]>([])
  let collection = $state.raw<string[][]>([])
  let ready = $state(false)
  let preview: HTMLElement
  const chosen = $derived(traits(id))
  const name = (t: ReturnType<typeof traits>) =>
    String(t.shape >= 32 ? species[t.shape - 32] : styles[t.cut])
  const items = $derived.by(() => {
    let list: string[] = []
    if (tab === 'Mix') {
      const people = ids.slice(0, count),
        rare = ids.slice(count)
      for (let j = 0; j < 60; j++) {
        const a = (j * 1511 + roll * 173) % 65521
        const bucket = (a * 3571) % 100 < chance ? rare : people
        list.push(bucket[a % bucket.length])
      }
    } else list = tab === 'People' ? ids.slice(0, count) : ids.slice(count)
    return list
      .filter(Boolean)
      .filter((key) => name(traits(key)).toLowerCase().includes(query.trim().toLowerCase()))
  })
  function choose(key: string) {
    if (!key) return
    id = key
    input = ''
  }
  function switchTab(group: string) {
    query = ''
    tab = group
    choose(items[0])
  }
  function shuffle() {
    roll++
    ids = collection.map((arr, i) => arr[(roll * 7 + i) % arr.length])
    choose(items[0])
  }
  onMount(() => {
    let paused = false
    async function prepare() {
      const groups = Array.from({ length: styles.length + species.length }, () => [] as string[])
      for (let i = 0; i < species.length; i++)
        for (let v = 0; v < variants; v++) groups[count + i].push(guestExample(i, v % 4, v >> 2))
      const prefix = '8da617bbc912bacf8b65e8f175c195a1d88677e57425e5f3bd274c621141'
      for (let i = 0; i < 65536; i++) {
        const key = prefix + i.toString(16).padStart(4, '0')
        const t = traits(key)
        const bucket = groups[t.shape < 32 ? t.cut : count + t.shape - 32]
        if (t.shape < 32 && bucket.length < 32) bucket.push(key)

        if (i === 2047) {
          ids = groups.map((arr) => arr[0])
          choose(items[0])
        }
        if (i % 2048 === 2047) {
          await new Promise((resolve) => setTimeout(resolve, 0))
          if (paused) return
        }
      }
      collection = groups
      ids = groups.map((arr, i) => arr[i < count ? 0 : i % arr.length])
      if (!id) choose(items[0])
      ready = true
    }
    prepare()
    return () => {
      paused = true
    }
  })
  function sprite(key: string, f: number, green: boolean) {
    return (canvas: HTMLCanvasElement) => {
      const c = canvas.getContext('2d')!
      const scale = canvas.width / 64
      c.setTransform(scale, 0, 0, scale, 0, 0)
      c.clearRect(0, 0, 64, 64)
      paintPassenger(c, key, f, green)
    }
  }
  async function measure() {
    running = true
    await new Promise((resolve) => setTimeout(resolve, 20))
    const pixels = new Uint8ClampedArray(240 * 624 * 4)
    const sample = Array.from(
      { length: 2000 },
      (_, i) => collection[i % count][Math.floor(i / count)],
    )
    const times = []
    for (let pass = 0; pass < 6; pass++) {
      const start = performance.now()
      for (let j = 0; j < sample.length; j++)
        drawPassenger(pixels, sample[j], 0, matrix, 240, (j % 20) * 12, Math.floor(j / 20) * 6, 8)
      if (pass) times.push(performance.now() - start)
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    bench = times.sort((a, b) => a - b)[2].toFixed(2) + ' ms · 2,000 cached seats'
    running = false
  }
</script>

<div class={{ gallery: true, green: matrix }}>
  <div class="bar">
    <a href="/"><img src={$logo} alt="TxStreet" /></a>
    <a href="/v/eth-btc">← Visualizer</a>
    <AppearanceToggle />
  </div>
  <main>
    <div class="heading">
      <div>
        <h1>Character gallery</h1>
        <p>TxStreet Characters v2 · Paste a transaction hash to see its character.</p>
      </div>
      <button class="mint" disabled={!ready} onclick={shuffle}>Shuffle cast ↻</button>
    </div>
    <div class="layout">
      <aside bind:this={preview}>
        {#if id}
          <div class="portrait">
            <canvas width="512" height="512" {@attach sprite(id, pose, matrix)}></canvas>
          </div>
          <div class="controls" aria-label="Character view">
            {#each [0, 6, 3] as f, i}<button aria-pressed={pose === f} onclick={() => (pose = f)}>
                {['Front', 'Side', 'Back'][i]}
              </button>{/each}
            <button aria-pressed={matrix} onclick={() => (matrix = !matrix)}>Matrix</button>
          </div>
          <h2>{name(chosen)}</h2>
          <p class="traits">
            {chosen.shape >= 32
              ? finishes[chosen.finish] + ' · Pattern ' + (chosen.variant + 1)
              : [
                  chosen.expression,
                  outfits[chosen.outfit],
                  chosen.accessory ? extras[chosen.accessory] : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
          </p>
          {#if ready && chosen.shape >= 32}
            <button
              class="cycle"
              onclick={() => {
                const index = count + chosen.shape - 32
                const next = collection[index][(chosen.finish * 4 + chosen.variant + 1) % variants]
                ids = ids.map((key, i) => (i === index ? next : key))
                choose(next)
              }}
            >
              Next variant · {chosen.finish * 4 + chosen.variant + 1}/{variants} ↻
            </button>
          {/if}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              if (traits(input.trim()).hex) choose(input.trim())
            }}
          >
            <input
              aria-label="Transaction hash"
              placeholder="Paste transaction hash"
              bind:value={input}
            /><button disabled={!traits(input.trim()).hex} aria-label="Show character">→</button>
          </form>
          {#if input && !traits(input.trim()).hex}<small>
              Enter 64 hexadecimal characters, with or without 0x.
            </small>{:else}<code>{id}</code>{/if}
          <button class="test" disabled={!ready || running} onclick={measure}>
            {running ? 'Measuring…' : bench || 'Benchmark seat drawing'}
          </button>
        {/if}
      </aside>
      <section>
        <div class="tools">
          <div class="controls">
            {#each groups as group}<button
                disabled={!ready}
                aria-pressed={tab === group}
                onclick={() => switchTab(group)}
              >
                {group}{group === 'Rare'
                  ? ' · ' + species.length
                  : group === 'People'
                    ? ' · ' + count
                    : ''}
              </button>{/each}
          </div>
          <input
            type="search"
            placeholder="Filter by name"
            aria-label="Filter by name"
            bind:value={query}
          />
        </div>
        {#if tab === 'Mix'}<label>
            Rare preview · {chance}% <input type="range" min="0" max="100" bind:value={chance} />
          </label>{/if}
        <p class="caption">
          Sample hashes · {tab === 'Mix'
            ? 'Preview only. Street odds stay fixed.'
            : tab === 'Rare'
              ? variants + ' variants each · about 1 in 109 transactions overall'
              : 'Select a portrait to inspect its details.'}
        </p>
        <div class="grid">
          {#each items as key, i}
            {const label = $derived(name(traits(key)))}
            <button
              class="tile"
              aria-pressed={key === id}
              onclick={() => {
                choose(key)
                if (matchMedia('(max-width:720px)').matches)
                  preview.scrollIntoView({ block: 'nearest' })
              }}
              title={label}
            >
              <div
                style:--portrait={[
                  '#cfdfdf',
                  '#e7d4c2',
                  '#ced7ee',
                  '#d2e2c7',
                  '#ead1d0',
                  '#decfe6',
                ][i % 6]}
              >
                <canvas width="160" height="160" {@attach sprite(key, pose, matrix)}></canvas>
              </div>
              <span>{label}</span>
            </button>
          {:else}<p>{ready ? 'No matches' : 'Drawing…'}</p>{/each}
        </div>
      </section>
    </div>
  </main>
</div>

<style>
  .gallery {
    color: var(--ink);
    min-height: 100dvh;
    background: var(--page);
  }
  .bar,
  .heading,
  .tools,
  .controls,
  form,
  label {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .bar,
  .heading,
  .tools {
    justify-content: space-between;
  }
  .bar {
    height: 66px;
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    padding: 0 4%;
  }
  .bar a:first-child {
    margin-right: auto;
  }
  .bar img {
    display: block;
    width: 141px;
  }
  a {
    color: var(--link);
    text-decoration: none;
    font-weight: 600;
  }
  main {
    display: block;
    max-width: 1390px;
    width: 92%;
    margin: auto;
    padding: 28px 0;
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1 {
    letter-spacing: -1.3px;
    font-size: clamp(24px, 3vw, 36px);
  }
  p,
  small,
  code,
  label {
    color: var(--muted);
    font-size: 14px;
  }
  .heading {
    margin-bottom: 26px;
  }
  .layout {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    gap: 28px;
    align-items: start;
  }
  aside {
    position: sticky;
    top: 12px;
    padding: 14px;
    border: 1px solid var(--rule);
    border-radius: 16px;
    background: var(--paper);
  }
  .portrait,
  .tile div {
    border-radius: 10px;
    background: var(--portrait, #c9ded9);
    display: grid;
    place-items: center;
    aspect-ratio: 1;
  }
  .green .portrait,
  .green .tile div {
    background: #072c21;
  }
  canvas {
    display: block;
    width: 91%;
    height: auto;
    filter: drop-shadow(0 4px #1821352a);
  }
  .controls {
    gap: 4px;
  }
  aside .controls {
    margin: 13px 0;
  }
  button {
    font-size: 13px;
    padding: 9px 12px;
    white-space: nowrap;
  }
  button:disabled {
    cursor: default;
    opacity: 0.62;
  }

  aside button {
    padding: 8px;
  }
  .controls button {
    flex: 1;
    font-weight: 550;
    border-radius: 7px;
    border: 1px solid var(--rule);
  }
  .controls button[aria-pressed='true'] {
    background: var(--active);
    border-color: var(--active);
    color: var(--on-active);
  }
  .mint {
    background: var(--primary);
    color: var(--on-primary);
  }
  .mint {
    padding: 12px 16px;
  }
  input {
    width: 100%;
    min-width: 0;
    padding: 9px;
    background: var(--page);
    border: 1px solid var(--edge);
    border-radius: 8px;
    font-size: 14px;
  }
  .tools input {
    max-width: 176px;
  }
  h2,
  .traits,
  .tile span {
    text-transform: capitalize;
  }
  form {
    margin: 14px 0 8px;
  }
  code {
    display: block;
    overflow-wrap: anywhere;
    font-size: 12px;
    user-select: all;
  }
  .cycle {
    margin-top: 8px;
    width: 100%;
    grid-column: 1/-1;
    color: var(--link);
  }
  .test {
    width: 100%;
    margin-top: 12px;
  }
  .caption {
    margin: 14px 0;
  }
  label {
    margin-top: 12px;
    white-space: nowrap;
  }
  .grid {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  }
  .tile {
    min-width: 0;
    padding: 4px;
    background: var(--paper);
    box-shadow: var(--card-shadow);
    border: 1px solid var(--rule);
    border-radius: 13px;
  }
  .tile[aria-pressed='true'] {
    background: var(--primary);
    color: var(--on-primary);
  }
  .tile:hover {
    border-color: var(--primary);
  }
  .tile span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    margin: 7px 2px 3px;
  }
  @media (max-width: 940px) {
    .tools {
      flex-wrap: wrap;
    }
    .tools input {
      max-width: none;
    }
    .layout {
      gap: 16px;
      grid-template-columns: 270px 1fr;
    }
  }
  @media (max-width: 380px) {
    .bar img {
      width: 108px;
    }
    .bar a {
      font-size: 13px;
    }
  }
  @media (max-width: 720px) {
    .layout {
      display: block;
    }
    aside {
      position: relative;
      top: 0;
      display: grid;
      grid-template-columns: 36% 1fr;
      column-gap: 10px;
      align-items: center;
      margin-bottom: 16px;
      padding: 10px;
    }
    .portrait {
      grid-row: 1/4;
    }
    aside .controls {
      grid-column: 1/-1;
      grid-row: 4;
      margin: 8px 0;
    }
    aside h2 {
      font-size: 18px;
    }
    .cycle {
      grid-row: 5;
    }
    aside form {
      margin: 4px 0;
      min-width: 0;
    }
    code,
    small,
    .test {
      grid-column: 1/-1;
    }
    .grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
    }
    .heading {
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    main {
      padding-top: 15px;
    }
    .tools .controls {
      width: 100%;
    }
    button {
      padding: 8px;
    }
  }
</style>
