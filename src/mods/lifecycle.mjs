// A broken cleanup must not interrupt the rest of the street teardown.
// Also handle a late cleanup returned by an async start after disable.
export function mountHook(start, fail, cleanupError) {
  let closed = false
  let cleanup
  function dispose() {
    const fn = cleanup
    cleanup = undefined
    try {
      if (fn) Promise.resolve(fn()).catch(cleanupError)
    } catch (error) {
      cleanupError(error)
    }
  }
  function ready(result) {
    if (typeof result === 'function') cleanup = result
    if (closed) dispose()
  }
  try {
    const result = start()
    if (result?.then)
      Promise.resolve(result).then(ready, (error) => {
        if (!closed) fail(error)
      })
    else ready(result)
  } catch (error) {
    fail(error)
  }
  return () => {
    closed = true
    dispose()
  }
}
