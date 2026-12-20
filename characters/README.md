# TxStreet Characters

This standalone ES module has no runtime dependencies. Copy this directory into a fork or install it from a local path. The gallery, street and explorer use edition 2 through `src/passengerV3.mjs`. The package subpath is `@txstreet/characters/edition2`.

```js
import { canonicalID, traits, paintPassenger, styles, species } from './characters/edition2.mjs'
const hash = canonicalID(txid)
if (!hash) throw new Error('Expected a 64-digit hex transaction ID')
const t = traits(hash)
const name = t.shape < 32 ? styles[t.cut] : species[t.shape - 32]
canvas.width = canvas.height = 256
const ctx = canvas.getContext('2d')
ctx.scale(4, 4)
paintPassenger(ctx, hash)
```

## Identity contract

The app renders all links with edition 2. The transaction hash still selects the same ticket, motif and finish. Some tickets have new artwork and names. The package root and `src/passengerV2.mjs` retain the original v1 reference art. Keep the reference checksums unchanged.

IDs normalize to lowercase without a leading 0x. A hash draws the same character across chains. Keep chain and full ID as the actual explorer key. Optional themes can recolor the character. Native artwork is deterministic, but browser smoothing, scale and screen pixels can differ.

- `traits(id)` selects stable indices. Use `styles`, `species`, `expressions`, `extras`, `outfits`, `finishes`, `gaits` and `palettes` to interpret them. Gaits multiply stride, lean and lift. They do not determine transaction priority.
- `paintPassenger(ctx,id,frame=0,matrix=false,feet=true)` draws the detailed portrait in a 64-unit square. Frames 0–2 face forward, 3–5 backward, and 6–8 left. Mirror the context to face right.
- `drawPassenger(rgba,id,frame=0,matrix=false,stride=64,left=0,top=0,diameter=64)` draws the simplified indexed cabin view into a Uint8ClampedArray. Use integer pixel coordinates. At native size, read all 64 hash digits in the 16 × 4 scarf or the 8 × 8 backpack. Reduced seats omit details and can look alike. Use `passengerPixel(id,frame,u,v)` for normalized cabin hit testing.
- Each rare species has four of 65,536 slots. Across 150 species this is about 0.916% for uniformly distributed hashes. Each of four motifs has nine possible finishes weighted 80, 48, 40, 32, 24, 16, 10, 5 and 1 out of 256. These are cosmetic only.
- The gallery uses synthetic examples. Its preview slider has no effect on transaction mapping.

Run `npm test` in street-lab for reference paths, native pixels, stitches, catalog coverage, rare assignments and picking. Run `node scripts/appearance-audit.mjs --audit` to check 100,000 synthetic native fronts.
