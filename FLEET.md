# From the original street to Street Lab

The reference implementation is under ../txstreet/src/components. These are observable rules to check before modifying motion or projections.

| V2 code | Behavior | Street Lab |
| --- | --- | --- |
| config.js, BTC and ETH userSettings.maxBuses | BTC defaults to five and allows 1–30. ETH defaults to 25 and allows 1–100. | App.svelte saves those limits. The count changes with projected demand. |
| street.js sortBuses, calcBusFees, updateAllBusPercent | Fit transactions into remaining room. Add another Bitcoin bus for a full block of overflow. Remove unused buses and leave a low-fee crowd. | bitcoinPacking.mjs packs known Bitcoin transactions locally by fee rate and weight. Known parents precede children. PoolDrawer shows coverage and overflow. |
| streets/ethereum.js getModSize, calcBusBaseFee, addBusTxs, addTxToBus | Estimate consumption, compute base fee, order by eligible tips, enforce sender nonce dependencies and try smaller transactions. | `gasEstimate.mjs` learns from up to 12 linked blocks of receipts. `gasBuses` checks that the full limit fits at entry, then deducts only estimated gas. Confirmed account floors and contiguous sender nonces govern eligibility. Each subsequent base fee rises or falls with projected gas usage. Keep empty slots through the last assigned transaction to preserve heights. The simulation assumes no new arrivals. Private flow and builder choices remain unknown. |
| street.js fillBusesAndLeave, processBlock, findBoarding | Reconcile predictions with the real block. Allow boarding to complete before departure. | blockExchange.mjs compares all assigned IDs against the actual child block and matches physical vehicles after the queue advances. traffic.ts reserves each walker until it reaches its destination. Missing IDs alone never imply confirmation. |
| game-objects/bus.js leave, leaveTween, moveToStop, moveLength | Close doors, accelerate, advance followers by the lead displacement and slow down at the stop. Brake lights come back on as the line stops. | fleet.mjs derives both positions from a single travel distance. The followers never advance farther than the leading bus. The pitch includes the shadow. Tail slots keep their progress on interrupted updates. |
| street.js busLeavingUpdate, game-objects/stoplight.js | Green during boarding and departure, yellow after passing the stop, then red. | streetSignal.ts follows the fleet clock and displays the upcoming height and transfer estimate. |
| street.js scrollY and checkView | Bound scrolling and avoid rendering the entire road’s passengers. | scene.ts reuses visible bus containers. laneScroll.mjs links the cameras on demand, including the confirmation road. |
| game-objects/person.js changeBus, exitBus, boardAndSkipLine; streets/bitcoin.js afterEnterBus | Reassignment through rear doors, shortcuts, and flashing the SegWit trailer. | Reassigned transactions leave the rear door and board through the next front door. Every Bitcoin forecast has individual assignments. A same-height change can trigger a transfer through the rear door. After confirmation the physical vehicle indices shift by one. Confirm witness semantics before animating a trailer. Do not infer assignments from ID order. |

V2 also stretches the Ethereum body above target gas and shifts later buses by the length change. Current artwork has a fixed footprint. Before adding variable lengths, replace the constant pitch with cumulative measured bounds and extend the spacing test. Do not stretch passenger sprites.

## Design intent

Use the original behavior as a test case. Preserve v3’s readable faces and varied routes. The live sidewalk selects open spots near each rank, keeps a rider’s place through small updates and allows overlap on the way to the door. A rider has an ID-based appearance across the street and cabin. Motion is evaluated from elapsed time and traveled distance. Avoid using arbitrary animation times to advance the observed head.

## Regression checks

Run npm test. Inspect a block change, including an open roof. Check a full, empty and shrinking street. Scroll each chain independently during departure. Open a bus, confirm its projected load, then inspect the actual block from the chain heading. Never equate projected membership with confirmation.
