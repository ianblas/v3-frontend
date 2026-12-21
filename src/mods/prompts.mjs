export const assistants = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/', query: 'q' },
  { name: 'Claude', url: 'https://claude.ai/new', query: 'q' },
  { name: 'Gemini', url: 'https://gemini.google.com/app', query: '' },
]

// Build only on an explicit click. Never truncate the idea to fit a URL.
export function launchURL(assistant, prompt) {
  if (!assistant.query) return assistant.url
  const url = new URL(assistant.url)
  url.searchParams.set(assistant.query, prompt)
  return url.href.length <= 2000 ? url.href : assistant.url
}

export const browserInstructions = `Use the [browser API](https://raw.githubusercontent.com/txstreet/v3-frontend/main/AGENTS.md#browser-installation) and support single and split streets.

Return one complete TypeScript code block I can paste into Mods → Create. Import { defineMod } from '../../src/mods/sdk' and use export default defineMod({ manifest, hooks }) with hooks.layer(root, chain, prefs, graphics).`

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
