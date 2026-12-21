export const browserInstructions = `Return one complete TypeScript code block. Import { defineMod } from '../../src/mods/sdk'. Use export default defineMod({ manifest, hooks }) with api: 1, id, name, author, version and description.

Use direct hooks or services in single and split views. hooks.layer() returns { update(frame) } per pane. frame.time is in seconds. frame.stat(label, value) adds a Data → Stats row. frame.hideHoverPaths() hides routes per frame.

Declare core overrides and clean up on disable. [SDK](https://raw.githubusercontent.com/txstreet/v3-mods/main/AGENTS.md)`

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
