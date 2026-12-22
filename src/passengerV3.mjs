// Gallery, inspectors, street textures and seat masks use the same cast.
export * from '../characters/edition2.mjs'
import * as cast from '../characters/edition2.mjs'

// One shared costume, never a replacement for the real transaction ID.
// Use the usual face, coat, shoes, walking rig and indexed seat masks.
export const isabella = 'monero/isabella'
const look = Object.freeze({
  ...cast.traits(isabella),
  shape: 0,
  cut: 96,
  outfit: 0,
  accessory: 0,
  gait: 0,
  shoes: 3,
  expressionIndex: 0,
  expression: 'calm',
  inks: { 1: 0x38251e, 2: 0xf2b18c, 3: 0xff731d, 4: 0xf56613, 8: 0x604238, 9: 0xff932d },
})
export const traits = (id) => (id === isabella ? look : cast.traits(id))

// Paper layers for her high ponytail, orange tie and side-swept fringe.
// The renderer uses the same paths for portraits, seats and hit testing.
function ponytail(_, side, back, { oval, poly }) {
  const hair = 1,
    lock = 8,
    tie = 9
  if (side || back) {
    const x = side ? 48 : 32
    oval(x, 14, 5, 6, tie)
    oval(x + 5, 22, side ? 9 : 15, 20, lock)
    poly(
      lock,
      x - 3,
      21,
      x + 13,
      18,
      x + 12,
      37,
      x + 15,
      46,
      x + 9,
      44,
      x + 6,
      54,
      x + 1,
      47,
      x - 4,
      50,
      x - 2,
      36,
    )
    if (back) {
      poly(hair, 17, 22, 23, 16, 22, 32, 29, 44, 25, 51, 19, 42)
      oval(26, 12, 2, 5, tie)
      return
    }
    poly(
      hair,
      10,
      20,
      21,
      10,
      39,
      10,
      46,
      18,
      40,
      39,
      35,
      31,
      31,
      22,
      22,
      24,
      25,
      20,
      14,
      24,
      4,
      24,
    )
    oval(37, 37, 4, 5, 2)
    oval(45, 12, 2, 4, tie)
    return
  }
  oval(42, 15, 12, 12, hair)
  poly(hair, 7, 28, 13, 13, 34, 9, 47, 13, 54, 29, 49, 26, 37, 18, 28, 24, 17, 26, 12, 32)
  poly(lock, 3, 27, 12, 17, 23, 11, 32, 11, 37, 16, 29, 21, 18, 24, 10, 29, 12, 26)
  poly(hair, 49, 24, 56, 29, 55, 43, 59, 52, 52, 49, 48, 52, 51, 39)
}
const guide = cast.createRenderer(undefined, undefined, ponytail, undefined, () => look)
export const paintPassenger = (ctx, id, ...args) =>
  (id === isabella ? guide : cast).paintPassenger(ctx, id, ...args)
export const drawPassenger = (buffer, id, ...args) =>
  (id === isabella ? guide : cast).drawPassenger(buffer, id, ...args)
export const passengerPixel = (id, frame, x, y) =>
  (id === isabella ? guide : cast).passengerPixel(id, frame, x, y)
