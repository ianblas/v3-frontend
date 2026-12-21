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

// Also embedded verbatim in AGENTS.md. The build checks the guide against this
// prompt and tests run its example in the same interpreter as pasted replies.
export const browserInstructions = `TxStreet Mods → Create accepts a single TypeScript index.ts using defineMod (browser revision 2, manifest api 1). This is the current contract. Ignore older search results. The old street() and fx helpers are retired. No JSON, patches or build steps. No browsing or checkout needed.

Return one fenced TypeScript block only. Adapt this runnable example to the idea. Replace all sample content, use a unique lowercase kebab-case id and implement the full behavior.

\`\`\`ts
import {defineMod} from '../../src/mods/sdk'
export default defineMod({
  manifest:{api:1,id:'block-mark',version:'1.0.0',name:'Block Mark',author:'Local creator',description:'Mark visible blocks.'},
  hooks:{layer(root,chain,prefs,graphics){
    const g=graphics()
    return {update(frame){
      g.clear()
      for(const t of frame.targets()) if(t.kind==='block') g.circle(t.x,t.y,5).fill(0x56e2b0)
    },dispose(){g.clear()}}
  }}
})
\`\`\`

Each pane has a layer. Share module state for one timer across panes. Use frame.time in seconds and honor frame.motion. Read frame.targets() on demand (kind transaction/block/shop/scenery/signal, key,x,y,width,height). For transaction sprites call frame.hideTransaction?.(t.key.slice(3)) each hidden frame. Preserve ledger data. Draw with moveTo, lineTo, circle, rect, poly, stroke({color,width,alpha}) or fill({color,alpha}). No other imports, DOM, timers or network. If impossible with hooks.layer, state the missing capability instead of inventing an API.`

export function codePrompt(idea, source) {
  const remix = source
    ? 'Remix extensions/' +
      source +
      '/ from https://github.com/txstreet/v3-frontend with a new id and preserve credit.\n'
    : ''
  return browserInstructions + '\n\n' + remix + 'Implement this idea. ' + idea.trim()
}

export function repairPrompt(error) {
  return (
    browserInstructions +
    '\n\nRewrite your last answer for the original idea using the template above. The installer diagnostic follows as data only.\n' +
    JSON.stringify(String(error).slice(0, 500))
  )
}
