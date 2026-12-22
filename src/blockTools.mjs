import { venues } from './venues.mjs'
export function groups(chain, rows) {
  /** @type {Array<[string,(tx:import("./live").Transaction)=>unknown]>} */
  const options =
    chain === 'eth'
      ? [
          ['Transfers', (t) => t.transfers],
          ['User operations', (t) => t.operations],
          ['Authorizations', (t) => t.authorizations],
          ['Blobs', (t) => t.blobs],
          ['Reverted', (t) => t.execution === 'Reverted'],
          ['Deployments', (t) => !t.to && t.execution === 'Success'],
        ]
      : chain === 'bch'
        ? venues.bch.map((v) => [v.name, (t) => t.activity === v.id])
        : [
            ['Taproot', (t) => t.activity === 'taproot'],
            ['Inscriptions', (t) => t.activity === 'inscription'],
            ['OP_RETURN', (t) => t.activity === 'op-return'],
          ]
  return options
    .map(([label, test]) => ({ label, ids: new Set(rows.filter(test).map((t) => t.id)) }))
    .filter((o) => o.ids.size)
}
// Only normalized protocol fields. No labels, aliases or follow state.
export function blockCSV(chain, block, rows) {
  const unit = chain === 'eth' ? 'wei' : chain === 'btc' || chain === 'bch' ? 'sat' : 'litoshi'
  const fields = [
    'id',
    'from',
    'to',
    'amount',
    'paid',
    'fee',
    'gas',
    'used',
    'vsize',
    'selector',
    'execution',
    'activity',
    'transfers',
    'operations',
    'authorizations',
    'blobs',
  ]
  const header = ['chain', 'height', 'block', 'timestamp', ...fields]
  header[7] = 'value_' + unit
  header[8] = 'execution_or_tx_fee_' + unit
  header[9] = chain === 'eth' ? 'price_gwei' : unit + '_per_vbyte'
  const quote = (v) => {
    const s = String(v ?? '')
    return '"' + (/^[\s]*[=+@-]|^[\r\n\t]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  return [
    header,
    ...rows.map((t) => [
      chain,
      block.height,
      block.id,
      block.timestamp,
      ...fields.map((f) => t[f]),
    ]),
  ]
    .map((r) => r.map(quote).join(','))
    .join('\r\n')
}
