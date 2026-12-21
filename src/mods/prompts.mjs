export const browserInstructions = `Return one complete TypeScript code block. Import { defineMod } from '../../src/mods/sdk'. Use export default defineMod({ manifest, hooks }) with api: 1, id, name, author, version, description.

Use hooks or services for single and split views. Coins use manifest.network + hooks.fetchStreet. hooks.layer() returns { update(frame) }. frame.time uses seconds. frame.stat(label, value) → Data → Stats. frame.hideHoverPaths() hides routes.

Declare replacements and clean up. [SDK](https://raw.githubusercontent.com/txstreet/v3-mods/main/AGENTS.md)`

export function codePrompt(idea, source) {
  return [
    'Build this TxStreet mod.',
    idea.trim(),
    /\b(?:coin|network|chain|blockchain)s?\b|\b(?:new|native|another|custom) street\b|\bstreet for\b/i.test(
      idea,
    ) &&
      'For a new coin use manifest.network {symbol,name,color,relay,feeUnit,sizeUnit} and async hooks.fetchStreet(network,signal,prefs) returning {block:{id,parent,height,timestamp,used,limit,rows},pending,stats?}. Rows have {id,fee,size,activity?}. Use Unix seconds, fee per size unit and real browser-readable data. Pass null for unavailable pending. TxStreet provides the picker, renderer and inspectors. See Native coins in the SDK.',
    source &&
      'Adapt https://github.com/txstreet/v3-frontend/tree/main/extensions/' +
        source +
        ' with a new id and credit the author.',
    browserInstructions,
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function repairPrompt(error) {
  return [
    'Fix the mod you just wrote. Keep the original idea.',
    'TxStreet reported ' + JSON.stringify(String(error).slice(0, 500)),
    browserInstructions,
  ].join('\n\n')
}
