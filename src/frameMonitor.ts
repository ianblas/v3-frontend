// Opt in with ?perf=1. Store timings only, never URLs, addresses or transaction data.
export function monitorFrames() {
  if (new URLSearchParams(location.search).get('perf') !== '1') return
  const output = document.createElement('output')
  output.style.cssText =
    'position:fixed;bottom:48px;left:10px;background:#101923ed;color:#93ffdf;font:12px monospace;padding:6px;pointer-events:none;z-index:99999'
  document.body.append(output)
  let previous = 0,
    start = 0,
    count = 0,
    peak = 0,
    frame = 0
  let slow = 0
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const scripts =
        (entry as PerformanceEntry & { scripts?: { invoker: string; duration: number }[] })
          .scripts ?? []
      const heaviest = scripts.slice().sort((a, b) => b.duration - a.duration)[0]
      console.debug(
        '[street frame]',
        Math.round(entry.startTime),
        Math.round(entry.duration),
        'ms',
        heaviest?.invoker ?? 'unattributed',
        Math.round(heaviest?.duration ?? 0),
      )
    }
  })
  if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))
    observer.observe({ type: 'long-animation-frame' })
  function reset() {
    start = previous = count = peak = 0
  }
  function sample(now: number) {
    if (previous && !document.hidden) {
      const gap = now - previous
      peak = Math.max(peak, gap)
      count++
      if (gap >= 50) slow++
      if (now - start >= 1000) {
        output.textContent =
          Math.round((count * 1000) / (now - start)) +
          ' fps · peak ' +
          Math.round(peak) +
          ' ms · ≥50 ms ' +
          slow
        reset()
      }
    }
    if (!start) start = now
    previous = now
    frame = requestAnimationFrame(sample)
  }
  document.addEventListener('visibilitychange', reset)
  frame = requestAnimationFrame(sample)
  return () => {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', reset)
    observer.disconnect()
    output.remove()
  }
}
