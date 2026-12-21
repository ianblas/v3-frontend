// Pixi listens on document in capture phase, even when a window or another
// renderer owns the event. Gate its move feature before that listener runs.
// Browser hit testing already accounts for pointer capture and CSS stacking.
export function canvasHover(canvas, features, root = window) {
  const initial = features.move
  let last
  function move(event) {
    const owns = event.target === canvas && event.pointerType !== 'touch'
    features.move = initial && owns
    if (owns) last = event
  }
  function leave() {
    last = undefined
    features.move = false
  }
  function cancel() {
    // Blur and cancellation can skip the native leave. Let Pixi clear its
    // tracked target and dispatch pointerout just as on a normal exit.
    if (last)
      canvas.dispatchEvent(
        new root.PointerEvent('pointerleave', {
          pointerId: last.pointerId,
          pointerType: last.pointerType,
          clientX: last.clientX,
          clientY: last.clientY,
        }),
      )
  }
  const movement = 'pointermove'
  features.move = false
  root.addEventListener(movement, move, true)
  root.addEventListener('blur', cancel)
  canvas.addEventListener('pointerover', move)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', cancel)
  return () => {
    root.removeEventListener(movement, move, true)
    root.removeEventListener('blur', cancel)
    canvas.removeEventListener('pointerover', move)
    canvas.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('pointercancel', cancel)
    features.move = initial
  }
}
