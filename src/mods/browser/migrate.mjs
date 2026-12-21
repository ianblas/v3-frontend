// One-way migration of literal calls in previously generated replies. Never
// evaluate the input or expose a second runtime. Emit a regular, editable
// defineMod module that goes through the same validation and isolated preview.
import { validate } from '../manifest.mjs'

const kinds = ['transaction', 'block', 'shop', 'signal', 'scenery']
function readLiterals(source) {
  if (typeof source !== 'string' || source.length > 32768)
    throw Error('Older replies over 32,768 characters need a rewrite.')
  let i = 0
  function fail(message) {
    throw Error('Line ' + source.slice(0, i).split('\n').length + ' · ' + message)
  }
  function take(re, message) {
    const skip = /(?:\s|\/\/[^\n\r]*)*/y
    skip.lastIndex = i
    skip.exec(source)
    i = skip.lastIndex
    re.lastIndex = i
    const m = re.exec(source)
    if (!m && message) fail(message)
    if (m) i = re.lastIndex
    return m?.[0]
  }
  function str() {
    return take(/(?:"[^"\\\n\r]*"|'[^'\\\n\r]*')/y, 'Expected quoted text.').slice(1, -1)
  }
  function num(lo, hi) {
    const n = Number(take(/-?(?:\d+(?:\.\d+)?|\.\d+)/y, 'Expected a number.'))
    if (n < lo || n > hi) fail('Expected a number from ' + lo + ' to ' + hi + '.')
    return n
  }
  const comma = () => take(/,/y, 'Expected a comma.')
  take(/street\s*\(/y, 'Unrecognized older reply.')
  const id = str()
  comma()
  const name = str()
  comma()
  const interval = num(1, 3600)
  comma()
  const kind = str()
  if (!kinds.includes(kind)) fail('Choose ' + kinds.join(', ') + '.')
  comma()
  take(/(?:fx|\(\s*fx\s*\))\s*=>\s*\{/y, 'Expected fx => {')
  const cues = []
  let start = 0,
    particles = 0
  while (!take(/\}/y)) {
    take(/fx\./y, 'Only fx calls with literal arguments are allowed.')
    const op = take(/[a-zA-Z]+/y, 'Expected an effect name.')
    take(/\(/y, 'Expected ( after ' + op + '.')
    if (op === 'at') start = num(0, Math.min(interval, 10))
    else {
      let color = 0
      if (op !== 'hide') {
        if (!['path', 'ring', 'burst', 'dot', 'line'].includes(op))
          fail('Unknown effect. Request a TypeScript rewrite.')
        const hex = str()
        if (!/^#[a-f\d]{6}$/i.test(hex)) fail('Use a color like "#85eaff".')
        color = parseInt(hex.slice(1), 16)
        comma()
      }
      const duration = num(0.05, 10)
      if (start + duration > interval + 1e-8) fail('Finish each effect within the interval.')
      if (op === 'hide' && kind !== 'transaction') fail('Only transactions can be hidden.')
      const args = []
      if (op === 'burst' || op === 'ring') {
        comma()
        args.push(num(1, op === 'burst' ? 32 : 160))
        if (op === 'burst') {
          particles += args[0]
          if (!Number.isInteger(args[0]) || particles > 64)
            fail('Use up to 64 particles in total, in whole numbers.')
        }
      } else if (op === 'path') {
        comma()
        args.push(num(0.5, 24))
        while (take(/,/y)) {
          if (args.length >= 65) fail('Use up to 32 points per path.')
          args.push(num(-1200, 1200))
          comma()
          args.push(num(-1200, 1200))
        }
        if (args.length < 5) fail('Provide at least two x,y points.')
      } else if (op === 'dot' || op === 'line') {
        for (let n = 0; n < 4; n++) {
          comma()
          args.push(num(-400, 400))
        }
        comma()
        args.push(num(0.5, 24))
      }
      cues.push({ op, start, duration, color, args })
      if (cues.length > 24) fail('Use at most 24 effects.')
    }
    take(/\)/y, 'Check the arguments for fx.' + op + '.')
    take(/;/y)
  }
  take(/\)/y, 'Incomplete older reply.')
  take(/;/y)
  take(/$/y, 'Unexpected content after the older reply.')
  if (!cues.length) fail('Add at least one effect.')
  return { id, name, interval, kind, cues }
}

// Interpolate only checked numeric literals. All user text goes through JSON.
function drawing({ op, args }) {
  const [a, b, c, d, w] = args
  switch (op) {
    case 'path': {
      const points = []
      for (let i = 1; i < args.length; i += 2) points.push(`x + ${args[i]}, y + ${args[i + 1]}`)
      return `g.poly([${points.join(', ')}], false).stroke({color, width:${a}, alpha})`
    }
    case 'ring':
      return `g.circle(x, y, ${Math.min(8, a)} * alpha + ${a} * t).stroke({color, width:3 * alpha + 0.1, alpha})`
    case 'burst':
      return `for (let i=0; i<${a}; i++) {
                const r=(24 + i%5 * 8) * t
                g.circle(x + Math.cos(i*2.4)*r, y + Math.sin(i*2.4)*r - 42*t + 62*t*t, 2.4*alpha + 0.1)
                  .fill({color:i%2 ? color : 0xc7faff, alpha})
              }`
    case 'line':
      return `g.moveTo(x + ${a}, y + ${b}).lineTo(x + ${a}*alpha + ${c}*t, y + ${b}*alpha + ${d}*t).stroke({color,width:${w},alpha})`
    case 'dot':
      return `g.circle(x + ${a}*alpha + ${c}*t, y + ${b}*alpha + ${d}*t, ${w}).fill({color,alpha})`
    default:
      throw Error('Unknown drawing.')
  }
}

function emit(cue) {
  const { start, duration, color, op } = cue
  const when = `age >= ${start} && age < ${start + duration}`
  if (op === 'hide') return `if (${when}) frame.hideTransaction?.(hit.id)`
  return `if (${when}) {
            const color = 0x${color.toString(16).padStart(6, '0')}
            if(frame.motion) {
              const t = (age - ${start}) / ${duration}, alpha = 1 - t
              ${drawing(cue)}
            } else if(!marked) {
              g.circle(x,y,14).stroke({color,width:2,alpha:0.75})
              marked=true
            }
          }`
}
export function migrate(source) {
  const { id, name, interval, kind, cues } = readLiterals(source)
  const manifest = validate(
    {
      api: 1,
      id,
      name,
      author: 'Local creator',
      version: '1.0.0',
      description: `Every ${interval} s, choose one visible ${kind} across the open streets.`,
    },
    true,
  )
  const end = Math.max(...cues.map((c) => c.start + c.duration))
  return `import {defineMod} from '../../src/mods/sdk'

const panes = new Set<symbol>()
const checked = new Set<symbol>()
let next: number | undefined
let turn: symbol | undefined
export default defineMod({
  manifest: ${JSON.stringify(manifest)},
  hooks: {
    layer(_root, _chain, _prefs, graphics) {
      const pane = Symbol(), g = graphics()
      panes.add(pane)
      let hit: {x:number,y:number,id:string,time:number} | undefined
      return {
        update(frame) {
          const now=frame.time
          next ??= now + ${interval}
          if(now >= next) {
            const all = [...panes]
            turn ??= all[Math.floor(Math.random()*all.length)]
            if(turn === pane || now - next > 0.15) {
              const choices = frame.targets().filter(t => {
                if(t.kind !== ${JSON.stringify(kind)} || t.width < 8) return false
                ${kind === 'transaction' ? "if(!t.key.startsWith('tx:')) return false" : ''}
                const n=t.nodes?.[0]
                if(n && (n.destroyed || !n.visible || !n.renderable || n.alpha < 0.25)) return false
                const y=t.y-frame.offset
                const x=frame.origin+t.x*(frame.mirrored ? -frame.scale : frame.scale)
                return y>42 && y<frame.height-18 && x>0 && x<frame.canvas.clientWidth
              })
              const t=choices[Math.floor(Math.random()*choices.length)]
              if(t) {
                hit={x:t.x,y:t.y,id:t.key.slice(3),time:now}
                next=now+${interval}
                turn=undefined
                checked.clear()
              } else {
                checked.add(pane)
                turn=all.find(p=>!checked.has(p))
                if(!turn || now-next>0.15) {
                  next=now+0.5
                  turn=undefined
                  checked.clear()
                }
              }
            }
          }
          if(!hit) return
          g.clear()
          const {x,y}=hit, age=now-hit.time
          if(age>=${end}) {hit=undefined; return}
          let marked=false
          ${cues.map(emit).join('\n          ')}
        },
        dispose() {
          checked.delete(pane)
          panes.delete(pane)
          if(turn===pane) turn=undefined
          if(!panes.size) next=undefined
          g.clear()
        }
      }
    }
  }
})`
}
