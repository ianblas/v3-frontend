export type Decoration = {
  ring?: number
  label?: string
  tint?: number
  scale?: number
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
export function compileFeatures(chain: Chain, builtins: Feature[], quick: Feature | null) {
  const decorate = (rider: Rider) => {
    let result: Decoration | undefined
    for (const f of builtins) {
      const style = f.decorate(rider, chain)
      if (style) Object.assign((result ??= {}), style)
    }
    const custom = quick?.decorate(rider, chain)
    if (custom) Object.assign((result ??= {}), custom)
    return result ?? plainStyle
  }
  return {
    decorate: builtins.length || quick ? decorate : () => plainStyle,
  }
}
export type Pipeline = ReturnType<typeof compileFeatures>
