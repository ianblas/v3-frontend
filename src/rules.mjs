// Only data is accepted from an external agent. Never evaluate pasted code.
export function parseRule(raw) {
  if (raw.length > 600) throw Error('Keep the rule under 600 characters.')
  const rule = JSON.parse(raw)
  if (!rule || Object.keys(rule).sort().join(',') !== 'chain,color,effect,field,minimum')
    throw Error('Use exactly chain, field, minimum, color and effect.')
  if (!['eth', 'btc', 'ltc', 'both'].includes(rule.chain))
    throw Error('Choose eth, btc, ltc or both.')
  if (!['fee', 'size'].includes(rule.field)) throw Error('Choose fee or size.')
  if (
    !Number.isInteger(rule.minimum) ||
    rule.minimum < 1 ||
    rule.minimum > (rule.field === 'fee' ? 89 : 5)
  )
    throw Error('Fee range is 1–89 and size range is 1–5.')
  if (!['halo', 'tint', 'grow'].includes(rule.effect)) throw Error('Choose halo, tint or grow.')
  if (typeof rule.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(rule.color))
    throw Error('Use a six-digit hex color.')
  return rule
}
export function asFeature(rule) {
  return {
    id: 'recipe:' + JSON.stringify(rule),
    name: 'Custom rule',
    enabled: true,
    description: 'Local rule',
    decorate(rider, chain) {
      if ((rule.chain === 'both' || rule.chain === chain) && rider[rule.field] >= rule.minimum) {
        const color = parseInt(rule.color.slice(1), 16)
        if (rule.effect === 'halo') return { ring: color }
        if (rule.effect === 'grow') return { ring: color, scale: 1.23 }
        return { tint: color }
      }
    },
  }
}
