import { compile } from './compile.mjs'
import { browserMod, describe, approvalFor } from './contract.mjs'

// Only called for an enabled installation after conflict and dependency resolution.
// Never import a URL or execute a review result supplied by a download.
export async function loadApproved(item, stillActive) {
  const { mod, origin, approval } = item
  if (!item.enabled || !approval || approval !== (await approvalFor(mod, origin)))
    throw Error('Review and approve this source for direct access.')
  if (!stillActive()) return
  const extension = new Function(compile(mod.source))()
  const actual = browserMod(mod.source, describe(extension))
  if (JSON.stringify(actual) !== JSON.stringify(mod))
    throw Error('Declarations changed since review. Keep the manifest and hooks constant.')
  return extension
}
