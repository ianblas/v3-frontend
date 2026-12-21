<script lang="ts">
  let {
    trigger = $bindable(),
    name,
    expanded,
    toggle,
  }: {
    trigger?: HTMLButtonElement
    name: string
    expanded: boolean
    toggle: () => void
  } = $props()
</script>

<button
  class="toggle"
  bind:this={trigger}
  aria-label={name + ' data'}
  title={name + ' recent blocks and activity'}
  aria-expanded={expanded}
  onclick={toggle}
>
  <svg
    width="16"
    height="16"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="6" height="6" rx="1" /><rect
      x="12"
      y="2"
      width="6"
      height="6"
      rx="1"
    /><rect x="2" y="12" width="6" height="6" rx="1" /><rect
      x="12"
      y="12"
      width="6"
      height="6"
      rx="1"
    />
  </svg>
  <span>Data</span>
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    aria-hidden="true"
  >
    <path d="M1 4l5 5 5-5" />
  </svg>
</button>

<style>
  .toggle:hover {
    background: var(--selected);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 550;
    height: 100%;
    padding: 5px clamp(7px, 2cqw, 20px);
    border-radius: 0;
    background: transparent;
    color: var(--ink);
  }
  .toggle svg:last-child {
    color: var(--muted);
  }
  .toggle[aria-expanded='true'] {
    box-shadow: inset 0 -2px var(--link);
    background: var(--selected);
  }
  .toggle[aria-expanded='true'] svg:last-child {
    transform: rotate(180deg);
  }
  @container (max-width:670px) {
    .toggle {
      font-size: 14px;
      padding-inline: 9px;
      gap: 6px;
    }
  }
  @container (max-width:535px) {
    .toggle {
      font-size: 14px;
      gap: 4px;
      padding-inline: 6px;
    }
    .toggle svg:first-child {
      display: none;
    }
  }
</style>
