export const browserInstructions = `Read the [TxStreet SDK](https://raw.githubusercontent.com/txstreet/v3-frontend/main/AGENTS.md#browser-installation) and support single and split streets.

Return one complete TypeScript code block I can paste into Mods → Create. Import { defineMod } from '../../src/mods/sdk' and use export default defineMod({ manifest, hooks }). Choose the hooks or services the idea needs. Declare core replacements and clean up on disable.`

export function codePrompt(idea, source) {
  return [
    'Build this TxStreet mod.',
    idea.trim(),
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
