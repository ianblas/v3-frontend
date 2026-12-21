import type { Graphics } from 'pixi.js'
import type { SceneFrame, Extension } from '../sdk'
import type { Mod } from '../types'
import { prepareReply } from './reply.mjs'

const worker = () => new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
export function inspectReply(
  text: string,
  signal: AbortSignal,
): Promise<{ mod: Mod; converted: boolean }> {
  const { source, converted } = prepareReply(text)
  const w = worker()
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish('The extension did not load in time.'), 15000)
    function stop() {
      finish('Review canceled.')
    }
    function finish(error?: string, mod?: Mod) {
      clearTimeout(timeout)
      signal.removeEventListener('abort', stop)
      w.terminate()
      if (mod) resolve({ mod, converted })
      else reject(Error(error || 'Unable to load this module.'))
    }
    signal.addEventListener('abort', stop, { once: true })
    w.onerror = () => finish('Could not start the extension worker. Reload the page and try again.')
    w.onmessage = ({ data }) => finish(data.message, data.op === 'ready' ? data.mod : undefined)
    w.postMessage({ op: 'load', source, review: true })
  })
}

type Output = { hide: string[]; layers: ([string, ...unknown[]][] | null)[] }
type Pane = {
  frame?: SceneFrame
  inks: Graphics[]
  busy: boolean
  hidden: string[]
  output?: Output
}
function targets(frame?: SceneFrame) {
  if (!frame) return '[]'
  return JSON.stringify(
    frame
      .targets()
      .slice(0, 4096)
      .map(({ key, kind, x, y, width, height, color, nodes }) => {
        const n = nodes?.[0]
        return {
          key,
          kind,
          x,
          y,
          width,
          height,
          color,
          nodes: n
            ? [
                {
                  visible: n.visible,
                  renderable: n.renderable,
                  alpha: n.alpha,
                  destroyed: n.destroyed,
                },
              ]
            : undefined,
        }
      }),
  )
}
function snapshot(f: SceneFrame, reduced: boolean) {
  const { chain, time, offset, height, origin, scale, mirrored, camera, matrix, canvas, head } = f
  return {
    chain,
    time,
    offset,
    height,
    origin,
    scale,
    mirrored,
    camera,
    matrix,
    motion: f.motion && !reduced,
    canvas: { clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight },
    head: head && {
      id: head.id,
      height: head.height,
      timestamp: head.timestamp,
      baseFee: head.baseFee,
      used: head.used,
      limit: head.limit,
      producer: head.producer,
    },
  }
}

// Only checked drawing primitives cross from the worker. Apply on the next
// scene tick so the renderer remains in charge of hit testing and visibility.
function paint(p: Pane, graphics: () => Graphics) {
  if (!p.output) return
  p.hidden = p.output.hide
  p.output.layers.forEach((commands, i) => {
    if (!commands) return
    const g = (p.inks[i] ??= graphics())
    g.clear()
    for (const [name, ...args] of commands) {
      const fn = g[name as keyof Graphics] as (...a: unknown[]) => unknown
      fn.apply(g, args)
    }
  })
  p.output = undefined
}

export function browserExtension(mod: Mod, failed: (reason: string) => void): Extension {
  let w: Worker | undefined,
    ready = false,
    serial = 0,
    timer: number | undefined
  const panes = new Map<number, Pane>()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function stop() {
    clearTimeout(timer)
    timer = undefined
    ready = false
    w?.terminate()
    w = undefined
  }
  function fail(reason: string) {
    if (!w) return
    stop()
    for (const p of panes.values()) {
      p.hidden = []
      p.output = undefined
      p.inks.forEach((g) => g.clear())
    }
    failed(reason)
  }
  function watch(ms: number) {
    if (timer == null)
      timer = window.setTimeout(() => fail('The extension stopped responding.'), ms)
  }
  function start() {
    const current = worker()
    w = current
    watch(15000)
    current.onerror = () => {
      if (w === current) fail('Could not load extension worker.')
    }
    current.onmessage = ({ data }) => {
      if (w !== current) return
      if (data.op === 'error') return fail(data.message)
      if (data.op === 'ready') {
        if (JSON.stringify(data.mod) !== JSON.stringify(mod))
          return fail('The manifest changed. Review this extension again.')
        ready = true
      }
      const p = panes.get(data.id)
      if (data.op === 'targets') {
        try {
          current.postMessage({ op: 'targets', text: targets(p?.frame) })
        } catch {
          fail('Could not snapshot the street.')
        }
        return
      }
      if (p && data.op === 'draw') {
        p.busy = false
        p.output = data.result
      }
      clearTimeout(timer)
      timer = undefined
      if ([...panes.values()].some((p) => p.busy)) watch(2500)
    }
    current.postMessage({ op: 'load', source: mod.source })
  }
  return {
    manifest: mod,
    settings: mod.controls,
    hooks: {
      layer(_root, _chain, prefs, graphics) {
        const id = ++serial
        const p: Pane = { busy: false, inks: [], hidden: [] }
        if (!w) start()
        panes.set(id, p)
        return {
          update(frame) {
            if (!ready || !w) return
            p.frame = frame
            try {
              paint(p, graphics)
              for (const tx of p.hidden) frame.hideTransaction?.(tx)
              if (!p.busy) {
                p.busy = true
                watch(2500)
                w.postMessage({
                  op: 'frame',
                  id,
                  frame: snapshot(frame, reduced.matches),
                  prefs: { ...prefs },
                })
              }
            } catch (e) {
              fail(e instanceof Error ? e.message : 'Drawing failed.')
            }
          },
          dispose() {
            panes.delete(id)
            if (!panes.size) stop()
            else w?.postMessage({ op: 'dispose', id })
          },
        }
      },
    },
  }
}
