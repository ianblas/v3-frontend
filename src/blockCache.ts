import type { Block } from './live'

// The relay serves the head. Preserve the exact blocks behind open block
// windows, which can be much larger than the localStorage quota.
let connection: Promise<IDBDatabase> | undefined
function db() {
  return (connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('txstreet-workspace', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('blocks')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  }))
}
export async function readBlock(id: string): Promise<Block | undefined> {
  try {
    const conn = await db()
    return await new Promise((resolve, reject) => {
      const req = conn.transaction('blocks').objectStore('blocks').get(id)
      req.onsuccess = () =>
        resolve(req.result?.id === id && Array.isArray(req.result.rows) ? req.result : undefined)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return undefined
  }
}
export async function cacheBlock(id: string, block?: Block) {
  try {
    const store = (await db()).transaction('blocks', 'readwrite').objectStore('blocks')
    if (block) store.put(block, id)
    else store.delete(id)
  } catch {
    /* The block link remains available when storage is disabled. */
  }
}
