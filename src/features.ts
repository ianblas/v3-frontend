import type { Mod, Companion } from './mods/types'
import { effects, matches } from './mods/library.mjs'
export type Decoration = {
  ring?: number
  label?: string
  tint?: number
  scale?: number
  companion?: Companion
}
export type Chain = 'eth' | 'btc' | 'ltc'
export type Rollup = 'arb' | 'base'
export type Street = Chain | Rollup
export function isRollup(chain: Street): chain is Rollup {
  return chain === 'arb' || chain === 'base'
}
export type Rider = { id: string; fee: number; size: number; streetScale?: number }
export type Feature = {
  id: string
  name: string
  description: string
  enabled: boolean
  decorate: (rider: Readonly<Rider>, chain: Chain) => Decoration | undefined
}
export const features = Object.values(
  import.meta.glob<Feature>('./features/*.ts', { eager: true, import: 'default' }),
)

export const plainStyle: Decoration = {}
// Compile on settings changes. The common no-effects path returns one shared
// value instead of allocating a list and a merged object per rider per frame.
export function compileFeatures(
  chain: Chain,
  builtins: Feature[],
  mods: Mod[],
  quick: Feature | null,
) {
  const visuals = mods.flatMap(({ visual: v }) =>
    v?.chains.includes(chain) ? [{ v, style: effects(v) as Decoration }] : [],
  )
  const companion = visuals.find((x) => x.style.companion)?.style.companion
  const decorate = (rider: Rider, seed: number) => {
    let result: Decoration | undefined
    for (const f of builtins) {
      const style = f.decorate(rider, chain)
      if (style) Object.assign((result ??= {}), style)
    }
    for (const { v, style } of visuals) {
      if (!matches(v, rider, seed)) continue
      if (!v.label && !result && !quick && visuals.length === 1) return style
      Object.assign((result ??= {}), style)
      if (v.label) result!.label = String(Number(rider[v.label].toPrecision(3)))
    }
    const custom = quick?.decorate(rider, chain)
    if (custom) Object.assign((result ??= {}), custom)
    return result ?? plainStyle
  }
  return {
    companion,
    decorate: builtins.length || visuals.length || quick ? decorate : () => plainStyle,
  }
}
export type Pipeline = ReturnType<typeof compileFeatures>
