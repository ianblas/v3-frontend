// Exact ABI signatures. A matching log describes what a contract emitted,
// not the identity of the issuer or a guarantee of a balance change.
export const topics = {
  transfer: '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  approval: '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925',
  operator: '0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31',
  single: '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62',
  batch: '0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb',
  operation: '0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f',
}
export const zero = '0x' + '0'.repeat(40)
export function decimal(raw, places) {
  if (!/^\d+$/.test(raw) || !Number.isInteger(places) || places < 0 || places > 255)
    return raw + ' raw units'
  if (!places) return raw
  const d = raw.padStart(places + 1, '0')
  return (d.slice(0, -places) + '.' + d.slice(-places)).replace(/\.?0+$/, '')
}
export function decodeLog(log) {
  if (
    !/^0x[\da-f]{40}$/i.test(log?.address) ||
    !Array.isArray(log.topics) ||
    !log.topics.every((t) => /^0x[\da-f]{64}$/i.test(t)) ||
    !/^0x(?:[\da-f]{64})*$/i.test(log.data)
  )
    return
  const t = log.topics.map((s) => s.toLowerCase()),
    sig = t[0]
  const addr = (i) => (/^0x0{24}/.test(t[i]) ? '0x' + t[i].slice(-40) : '')
  const n = (log.data.length - 2) / 64
  const word = (i) => BigInt('0x' + log.data.slice(2 + i * 64, 66 + i * 64))
  const from = addr(1),
    to = addr(2)
  if (
    sig === topics.operation &&
    t.length === 4 &&
    n === 4 &&
    addr(2) &&
    addr(3) &&
    word(1) <= 1n
  ) {
    return {
      kind: 'User operation',
      from: addr(2),
      to: addr(3),
      hash: t[1],
      nonce: String(word(0)),
      success: word(1) === 1n,
      cost: String(word(2)),
      gas: String(word(3)),
    }
  }
  if (!from || !to) return
  if (sig === topics.transfer || sig === topics.approval) {
    const kind = sig === topics.transfer ? 'Transfer' : 'Approval'
    if (t.length === 3 && n === 1) return { kind, from, to, value: String(word(0)) }
    if (t.length === 4 && n === 0)
      return { kind: 'NFT ' + kind.toLowerCase(), from, to, token: String(BigInt(t[3])) }
  }
  if (sig === topics.operator && t.length === 3 && n === 1 && word(0) <= 1n)
    return { kind: word(0) ? 'Operator enabled' : 'Operator revoked', from, to }
  if (t.length !== 4 || !addr(3)) return
  if (sig === topics.single && n === 2)
    return {
      kind: 'ERC-1155',
      from: to,
      to: addr(3),
      token: String(word(0)),
      value: String(word(1)),
    }
  if (sig === topics.batch && n >= 4 && word(0) === 64n) {
    const count = Number(word(2))
    if (
      count > 2048 ||
      n !== 4 + 2 * count ||
      word(1) !== BigInt((3 + count) * 32) ||
      word(3 + count) !== word(2)
    )
      return
    return {
      kind: 'ERC-1155 batch',
      from: to,
      to: addr(3),
      items: Array.from({ length: count }, (_, i) => ({
        token: String(word(i + 3)),
        value: String(word(i + 4 + count)),
      })),
    }
  }
}
const quantity = (x) => typeof x === 'string' && /^0x[\da-f]{1,64}$/i.test(x)
export function fees(tx) {
  if (!Number.isSafeInteger(tx.used) || tx.used <= 0 || !quantity(tx.effectiveGasPrice)) return
  const price = BigInt(tx.effectiveGasPrice),
    used = BigInt(tx.used)
  const base = quantity(tx.baseFeePerGas) ? BigInt(tx.baseFeePerGas) : null
  const blob =
    quantity(tx.blobGasUsed) && quantity(tx.blobGasPrice)
      ? BigInt(tx.blobGasUsed) * BigInt(tx.blobGasPrice)
      : null
  const split = base != null && base <= price
  return {
    burn: split ? String(base * used) : null,
    tip: split ? String((price - base) * used) : null,
    blob: blob == null ? null : String(blob),
    total:
      blob == null && (tx.type === '0x3' || tx.blobVersionedHashes?.length)
        ? null
        : String(used * price + (blob ?? 0n)),
  }
}

// Net movement per participant and emitter. Never merge tokens by symbol or
// include an approval, NFT, or requested call as a fungible transfer.
export function tokenDeltas(events) {
  const accounts = new Map()
  for (const { log, event } of events) {
    if (event?.kind !== 'Transfer') continue
    for (const [id, sign] of [
      [event.from, -1n],
      [event.to, 1n],
    ]) {
      if (id === zero) continue
      const assets = accounts.get(id) ?? new Map()
      const token = log.address.toLowerCase()
      assets.set(token, (assets.get(token) ?? 0n) + BigInt(event.value) * sign)
      accounts.set(id, assets)
    }
  }
  return [...accounts]
    .map(([address, assets]) => ({
      address,
      changes: [...assets]
        .filter(([, n]) => n !== 0n)
        .map(([token, n]) => ({ token, positive: n > 0n, value: String(n < 0n ? -n : n) })),
    }))
    .filter((r) => r.changes.length)
}
