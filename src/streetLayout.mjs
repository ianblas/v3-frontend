// Horizontal street coordinates before mirroring. Door, aisle and movement
// all use the same units, regardless of device pixel ratio.
// Keep the artwork at full scale and give the recovered margins to the queue.
// A single light source above the screen's left edge, even in mirrored lanes.
export const lightOffset = (mirrored, x) => (mirrored ? -x : x)
export const marketLotEnd = 130
export const marketEdge = marketLotEnd - 18
export const marketExitX = marketEdge + 8
export const busCenter = 419
export const laneEdge = 496
export const doorHalfSpan = 24
export const rearDoorY = 222
export const threshold = busCenter - 49
export const curbX = busCenter - 82
export const queueEdge = curbX - 16
export const sidewalkCenter = (marketEdge + curbX) / 2
export const approachX = (beat) => marketEdge + 15 + (queueEdge - marketEdge - 15) * beat
