// 0 before the first frame, 1 for the street, 2 with a block, 3 with the live inventory.
export function readyState(frame, blocksFailed, poolSettled, expired) {
  if (!frame) return { label: 'Loading artwork…', ready: false }
  if (frame === 3) return { label: 'Ready', ready: true, state: 'ready' }
  if (frame === 2 && (poolSettled || expired))
    return { label: 'Blocks only', ready: true, state: 'limited' }
  if (blocksFailed || expired) return { label: 'Feed delayed', ready: true, state: 'limited' }
  return { label: frame === 1 ? 'Loading block…' : 'Checking mempool…', ready: false }
}
