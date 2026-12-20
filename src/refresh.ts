// Poll only while visible. Keep a single request in flight and refresh on return.
export function refreshWhileVisible(
  load: (signal: AbortSignal) => Promise<void | number>,
  ms: number,
) {
  const stop = new AbortController()
  let timer = 0,
    busy = false
  async function run() {
    clearTimeout(timer)
    if (document.hidden || busy || stop.signal.aborted) return
    busy = true
    let delay = ms
    try {
      delay = (await load(stop.signal)) ?? ms
    } finally {
      busy = false
      if (!document.hidden && !stop.signal.aborted) timer = window.setTimeout(run, delay)
    }
  }
  document.addEventListener('visibilitychange', run)
  void run()
  return () => {
    stop.abort()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', run)
  }
}
