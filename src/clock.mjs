import { readable } from 'svelte/store'

// One wall clock for all consumers. Align to real seconds so background tab
// throttling and sleep never turn into accumulated drift.
export function wallClock(env = globalThis) {
  return readable(env.Date.now(), (set) => {
    let timer
    function tick() {
      env.clearTimeout(timer)
      if (env.document.hidden) return
      const now = env.Date.now()
      set(now)
      timer = env.setTimeout(tick, 1000 - (now % 1000))
    }
    env.document.addEventListener('visibilitychange', tick)
    tick()
    return () => {
      env.clearTimeout(timer)
      env.document.removeEventListener('visibilitychange', tick)
    }
  })
}

export const clock = wallClock()
