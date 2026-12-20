import { headpiece, headNames, workwear } from './headpieces.mjs'
// The catalog order is a published part of the transaction ID mapping.
// Each new drawing replaces a named slot, never its ticket or finish.
import { carnival } from './carnival.mjs'
import {
  createRenderer,
  species as original,
  haircuts as originalCuts,
  styles as oldStyles,
} from './index.mjs'
import { drawGuest } from './guestCast.mjs'
import { market } from './market.mjs'
import { machines } from './machines.mjs'
import { wildlife } from './wildlife.mjs'
import { wonders } from './wonders.mjs'
import { pen } from './paper.mjs'
export * from './index.mjs'
export const version = 2
export const styles = Object.freeze([...oldStyles.slice(0, 112), ...headNames])

// Names are explicit by ticket, independent of module order.
const slots = {
  8: 'Cow abduction',
  12: 'Roller derby',
  36: 'Treasure mimic',
  38: 'Moon wizard',
  41: 'High voltage',
  42: 'Paper pilot',
  48: 'Shrimp rider',
  54: 'Fennec fox',
  63: 'Bubble bath',
  64: 'Hedgehog',
  68: 'Hammerhead',
  91: 'Parade dragon',
  92: 'Meltdown',
  93: 'Pizza glider',
  95: 'Melon moon',
  96: 'Count Garlic',
  97: 'Snail express',
  100: 'Pickle outlaw',
  101: 'Croissant moon',
  102: 'Donut diver',
  103: 'Taco night',
  104: 'Balloon dog',
  105: 'Deep sea diver',
  106: 'Sword in stone',
  107: 'Phoenix',
  108: 'Graveyard shift',
  109: 'Double trouble',
  110: 'Lake monster',
  111: 'Gumball bandit',
  112: 'Jester',
  113: 'Wish granter',
  114: 'Sock puppet',
  115: 'Viking',
  116: 'Undercover spy',
  117: 'Prospector mole',
  118: 'Critical hit',
  119: 'Disco skeleton',
  121: 'Umbrella spirit',
  122: 'Seal of approval',
  123: 'Snowboard ghost',
  126: 'Time warp',
  127: 'Castle keeper',
  129: 'Wandering tower',
  131: 'Yeti',
  132: 'Sandworm',
  133: 'Crystal crab',
  136: 'Tornado',
  137: 'Snowman',
  138: 'Balloon race',
  139: 'Star whale',
  141: 'Pirate captain',
  142: 'King coin',
  143: 'Hourglass',
  144: 'Fortune teller',
  148: 'Origami crane',
}
export const species = Object.freeze(original.map((name, i) => slots[i] ?? name))
export const haircuts = Object.freeze([...originalCuts.slice(0, 32), ...species])
const cast = { ...market, ...machines, ...wildlife, ...wonders, ...carnival }
const artists = species.map((name) => cast[name])
export const redesigned = Object.freeze(species.filter((_, i) => artists[i]))

function paintGuest(index, side, back, brush, variant) {
  const i = index + 4,
    draw = artists[i]
  if (!draw) return drawGuest(index, side, back, brush, variant)
  draw(pen(brush, side, back, variant))
}
// Stable spot inks keep a cherry red, a yolk gold, and a display bright
// through every dye. Use existing mask slots and tint them with the theme.
function spotInks(i, c) {
  if (!artists[i]) return
  c[8] = 0x61e7cb
  c[9] = 0x9ad2e8
  c[10] = 0xe94b48
  c[11] = 0xff9397
  c[12] = 0xffc348
  c[15] = 0x399856
}
export const { paintPassenger, drawPassenger, passengerPixel } = createRenderer(
  paintGuest,
  spotInks,
  headpiece,
  workwear,
)
