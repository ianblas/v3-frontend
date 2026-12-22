<script lang="ts">
  import { explorer } from './explorerPreference.mjs'
  import type { Chain } from './features'
  import { sharePath } from './sharing.mjs'
  import { short } from './live'
  let {
    chain,
    id,
    kind = 'tx',
    compact = false,
  }: {
    chain: Chain
    id: string
    kind?: 'tx' | 'address' | 'block'
    compact?: boolean
  } = $props()
  const linkable = $derived(
    !!sharePath(chain, kind, id) ||
      (String(chain) === 'xmr' && kind !== 'address' && /^[0-9a-f]{64}$/.test(id)),
  )
  const target = $derived($explorer(chain, kind, id))
  const url = $derived(new URL(target, location.origin).href)
  const label = $derived(kind === 'tx' ? 'transaction' : kind)
  const title = $derived(chain.toUpperCase() + ' ' + label + ' · ' + short(id))
  const native = typeof navigator.share === 'function'
  let open = $state(false)
  let message = $state('')
  let field = $state<HTMLInputElement>()
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      message = 'Link copied'
    } catch {
      field?.focus()
      field?.select()
      message = 'Copy the selected link to share it.'
    }
  }
  async function send() {
    try {
      await navigator.share({ title: 'TxStreet · ' + title, url })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        message = 'Use Copy link to share this page.'
    }
  }
</script>

{#if linkable}
  <button
    class={{ share: true, compact }}
    aria-label={'Share ' + label}
    title={'Share ' + title}
    aria-haspopup="dialog"
    onclick={() => {
      message = ''
      open = true
    }}
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="6" cy="12" r="3" /><circle cx="18" cy="5" r="3" /><circle cx="18" cy="19" r="3" />
      <path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" />
    </svg>
    {#if !compact}Share{/if}
  </button>
  {#if open}
    <dialog
      aria-label={'Share ' + label}
      {@attach (el) => el.showModal()}
      onclose={() => (open = false)}
    >
      <form method="dialog">
        <strong>Share {label}</strong>
        <button aria-label="Close share dialog">×</button>
      </form>
      <p><img src={'/art/' + chain + '.png'} alt="" />{title}</p>
      <input
        bind:this={field}
        readonly
        value={url}
        aria-label="Page link"
        onfocus={() => field?.select()}
      />
      <div class="choices">
        <button class="copy" onclick={copy}>Copy link</button>
        {#if native}<button onclick={send}>Share via…</button>{/if}
        <a href={target} target="_blank" rel="noopener noreferrer">Open page ↗</a>
      </div>
      <small role="status">{message}</small>
    </dialog>
  {/if}
{/if}

<style>
  .share,
  form,
  p,
  .choices {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .share {
    display: inline-flex;
    vertical-align: middle;
    color: var(--link);
    padding: 8px 10px;
    background: var(--selected);
    font-size: 13px;
  }
  .compact {
    padding: 6px;
    margin-inline: 3px;
    background: transparent;
  }
  dialog {
    border: 1px solid var(--edge);
    border-radius: 13px;
    box-shadow: var(--window-shadow);
    background: var(--paper);
    color: var(--ink);
    text-align: left;
    width: min(435px, 94vw);
    padding: 20px;
    font: 14px/1.5 system-ui;
  }
  dialog::backdrop {
    background: #11263b69;
  }
  form {
    justify-content: space-between;
    font-size: 19px;
  }
  form button {
    font-size: 20px;
    padding: 1px 10px;
  }
  p {
    color: var(--muted);
    margin: 16px 0 12px;
    font-size: 13px;
  }
  img {
    width: 24px;
  }
  input {
    width: 100%;
    padding: 12px;
    background: var(--page);
    color: var(--ink);
    border: 1px solid var(--edge);
    border-radius: 9px;
    font: 13px/1.4 monospace;
  }
  .choices {
    flex-wrap: wrap;
    margin-top: 16px;
  }
  .choices button,
  a {
    font-size: 13px;
    padding: 9px 11px;
  }
  .copy {
    background: var(--primary);
    color: var(--on-primary);
  }
  a {
    color: var(--link);
    text-decoration: none;
    margin-left: auto;
    font-weight: 650;
  }
  a:hover {
    text-decoration: underline;
  }
  small {
    color: var(--good);
    display: block;
    min-height: 1.5em;
    margin-top: 6px;
    font-size: 13px;
  }
</style>
