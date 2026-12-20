const header = document.querySelector('#launcher header')!
const menu = header.querySelector('button')!
function menuOpen(show: boolean) {
  header.classList.toggle('expanded', show)
  menu.setAttribute('aria-expanded', String(show))
}
menu.onclick = () => {
  const open = !header.classList.contains('expanded')
  menuOpen(open)
  if (open) header.querySelector<HTMLAnchorElement>('nav a')?.focus()
}
header.addEventListener('focusout', (e) => {
  if (e instanceof FocusEvent && e.relatedTarget && !header.contains(e.relatedTarget as Node))
    menuOpen(false)
})
const pickers = Array.from(document.querySelectorAll<HTMLElement>('.pick'))
const swap = document.querySelector<HTMLButtonElement>('.swap')!
const launch = document.querySelector<HTMLAnchorElement>('.launch')!
const tour = document.querySelector<HTMLAnchorElement>('.tour')!
const mobile = matchMedia('(max-width:759px)')
const selection = pickers.map(
  (el) => el.querySelector<HTMLElement>('[aria-pressed=true]')!.dataset.id!,
)
function close() {
  for (const el of pickers) {
    el.querySelector('button')!.setAttribute('aria-expanded', 'false')
    el.querySelector<HTMLElement>('.choices')!.hidden = true
  }
}
function update() {
  if (!launch) return
  pickers.forEach((el, index) => {
    const id = selection[index]
    const btn = el.querySelector('button')!
    const current = el.querySelector<HTMLButtonElement>('[data-id="' + id + '"]')!
    btn.querySelector('span')!.replaceWith(current.querySelector('span')!.cloneNode(true))
    btn.setAttribute(
      'aria-label',
      (index ? 'Right' : 'Left') + ' street, ' + btn.textContent!.trim(),
    )
    for (const option of el.querySelectorAll<HTMLButtonElement>('[data-id]')) {
      option.setAttribute('aria-pressed', String(option === current))
      option.disabled = !!index && !selection[1] && option.dataset.id === selection[0]
    }
  })
  swap.disabled = !selection[1]
  const path = '/v/' + (mobile.matches ? selection[0] : selection.filter(Boolean).join('-'))
  launch.href = path
  tour.href = path + '?tour=1'
}
pickers.forEach((el, index) => {
  const btn = el.querySelector('button')!
  const panel = el.querySelector<HTMLElement>('.choices')!
  const options = Array.from(panel.querySelectorAll('button'))
  function open() {
    close()
    panel.hidden = false
    btn.setAttribute('aria-expanded', 'true')
    options
      .find((option) => option.getAttribute('aria-pressed') === 'true')
      ?.focus({ preventScroll: true })
  }
  btn.onclick = () => (panel.hidden ? open() : close())
  el.onkeydown = (e) => {
    if (e.key === 'Escape') {
      close()
      btn.focus()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    if (panel.hidden) {
      open()
      return
    }
    const enabled = options.filter((option) => !option.disabled)
    const i = enabled.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? enabled.length - 1
          : (i + enabled.length + (e.key === 'ArrowDown' ? 1 : -1)) % enabled.length
    enabled[next].focus()
  }
  el.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !el.contains(e.relatedTarget as Node)) close()
  })
  for (const option of options)
    option.onclick = () => {
      const id = option.dataset.id!
      if (id === selection[1 - index] && selection[index]) selection[1 - index] = selection[index]
      selection[index] = id
      close()
      update()
      btn.focus()
    }
})
if (swap) {
  swap.onclick = () => {
    selection.reverse()
    update()
  }
  mobile.addEventListener('change', update)
  update()
}
document.addEventListener('pointerdown', (e) => {
  if (!header.contains(e.target as Node)) menuOpen(false)
  if (!pickers.some((el) => el.contains(e.target as Node))) close()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && header.classList.contains('expanded')) {
    menuOpen(false)
    menu.focus()
  }
})

// The illustrated poster is the complete fallback. Fetch the reel only when visible.
const preview = document.querySelector<HTMLVideoElement>('.scene video')
const playback = document.querySelector<HTMLButtonElement>('.playback')
if (preview && playback && preview.canPlayType('video/mp4')) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  let enabled = !reduced.matches && !connection?.saveData
  let visible = false
  playback.hidden = false
  const playing = (on: boolean) => {
    playback.classList.toggle('playing', on)
    playback.setAttribute('aria-label', (on ? 'Pause' : 'Play') + ' street preview')
  }
  const updatePreview = () => {
    if (!enabled || !visible || document.hidden) {
      preview.pause()
      playing(false)
      return
    }
    if (!preview.src) preview.src = preview.dataset.src!
    preview.muted = true
    void preview.play().catch((error) => {
      if (error.name !== 'AbortError') {
        enabled = false
        playing(false)
      }
    })
  }
  preview.onplaying = () => {
    preview.classList.add('ready')
    playing(true)
  }
  preview.onpause = () => playing(false)
  preview.onerror = () => {
    preview.classList.remove('ready')
    playback.hidden = true
    enabled = false
  }
  playback.onclick = () => {
    enabled = preview.paused
    updatePreview()
  }
  reduced.onchange = () => {
    enabled = !reduced.matches && !connection?.saveData
    if (reduced.matches) preview.classList.remove('ready')
    updatePreview()
  }
  document.addEventListener('visibilitychange', updatePreview)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    updatePreview()
  }).observe(preview)
}
export {}
