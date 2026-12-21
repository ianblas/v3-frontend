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

export function codePrompt(idea, source, origin) {
  if (!origin.startsWith('https://'))
    origin = 'https://raw.githubusercontent.com/txstreet/v3-frontend/main'
  return [
    'Build this as a working TxStreet API 1 TypeScript extension. ' + idea.trim(),
    'Source https://github.com/txstreet/v3-frontend · catalog https://github.com/txstreet/v3-mods. Inspect ' +
      origin +
      '/AGENTS.md and https://raw.githubusercontent.com/txstreet/v3-frontend/main/src/mods/sdk.ts plus relevant host code. Infer the required hooks and settings yourself.',
    'I want to paste the result in Mods → Create without editing files. When possible use one self-contained index.ts importing only {defineMod} and types from "../../src/mods/sdk". Default export defineMod with manifest {api:1,id,name,version:"1.0.0",author,description}, optional settings, hooks.layer(root,chain,prefs,graphics) returning {update(frame),dispose()}. Use frame.time (seconds), frame.motion, frame.targets() snapshots (kind, key, x, y, width, height), frame.hideTransaction?.(rawId) each hidden frame, graphics() with Pixi v8 paths and fill/stroke. See guide for limits. No DOM, timers, network or other libraries.',
    source
      ? 'Remix extensions/' + source + '/ with a new id and preserve credit.'
      : 'Choose a unique lowercase kebab-case id.',
    'Implement the full idea including cleanup and split streets. Preserve ledger data. If extra hooks or files are essential, explain what needs a frontend build and implement it in the checkout. Report only checks actually run. For browser installation finish with exactly one fenced TypeScript block containing the complete module. No patches, commands or text after it.',
  ].join('\n\n')
}
