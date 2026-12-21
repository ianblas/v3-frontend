// Give newly active destinations a turn without swapping a visible facade.
export function shopRotation(fallback) {
  let choices = []
  let remaining = []
  const recent = []
  function update(data) {
    const unique = new Map()
    const names = new Set()
    for (const source of [data, fallback]) {
      for (let i = 0; i < 30; i++)
        for (const chain of ['eth', 'btc']) {
          const shop = source?.[chain]?.[i]
          if (
            !shop ||
            typeof shop.id !== 'string' ||
            typeof shop.name !== 'string' ||
            typeof shop.icon !== 'string' ||
            !Number.isInteger(shop.color)
          )
            continue
          const key = shop.name.toLowerCase()
          if (unique.has(shop.id) || names.has(key)) continue
          unique.set(shop.id, shop)
          names.add(key)
        }
    }
    choices = [...unique.values()]
    remaining = []
  }
  update(fallback)
  function take() {
    if (!remaining.length) remaining = [...choices]
    const gap = Math.min(choices.length - 1, Math.ceil(choices.length * 0.8))
    const blocked = new Set(recent.slice(0, gap))
    const available = remaining.filter((shop) => !blocked.has(shop.name.toLowerCase()))
    // If the feed changed mid-cycle, prefer the least recently shown name.
    const shop = available.length
      ? available[Math.floor(Math.random() * Math.min(available.length, 4))]
      : remaining.reduce((a, b) =>
          recent.indexOf(a.name.toLowerCase()) > recent.indexOf(b.name.toLowerCase()) ? a : b,
        )
    remaining.splice(remaining.indexOf(shop), 1)
    recent.unshift(shop.name.toLowerCase())
    recent.length = Math.min(recent.length, 40)
    return shop
  }
  return { take, update }
}
