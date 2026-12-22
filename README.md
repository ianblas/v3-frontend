# TxStreet V3 · frontend

TxStreet V3 visualizer, explorer, launcher and mod engine.

Use Node 22 or later. Run `npm ci`, then `npm run dev`. The development proxy expects a processor on localhost port 5183. Clone [v3-processor](https://github.com/txstreet/v3-processor) alongside this directory and run `go run .` there, or use `npm run local` here to build and launch both on port 5185.

Run `npm test` and `npm run build` before submitting. Deploy only dist. Use VITE_RELAY_ORIGIN for the HTTPS relay and VITE_BETA_ORIGIN for the public preview. Keep credentials out of browser builds.

The bundled registry and extension library are release snapshots from v3-registry and v3-mods. Review updates in those repositories first.

## Mods

[Create a mod](https://txstreet-beta.pages.dev/mods?tab=create) by describing it to an agent. Paste the TypeScript response, review it and enable it. **Add repo** opens a public repository’s `index.ts` or a direct TypeScript file in the same review box.

**Only enable code you trust.** Review reads declarations in isolation. After confirmation, a mod runs with page access and can change displayed data, read site storage and contact external services. Use [safe mode](https://txstreet-beta.pages.dev/mods?mods=off) to disable a problem mod.

See the [creator guide](AGENTS.md#browser-installation) for the browser API and [v3-mods](https://github.com/txstreet/v3-mods) for submissions. Use `npm run mods:new -- my-id` to scaffold a bundled extension. Run `npm run check:mods` and `npm run mods:pack -- ../txstreet-mods` to prepare a standalone library snapshot in a new folder. Preview a submitted directory with `npm run mods:adopt -- path/to/extension` before approving it.

## Browse the explorer

Open [Explorer](http://127.0.0.1:5180/explorer) to follow all three block heights and the selected network’s pending inventory. The explorer uses the relay’s default Ethereum provider. Recent blocks, transactions, addresses and search results lead to standalone records. Mempool, charts and statistics stay in the explorer, with a project directory on Ethereum. A projected height such as `/explorer#eth/next/26673390` resolves to the confirmed block page once the relay can return its hash. The street workspace remains separate.

The homepage montage is a silent recording of the visualizer and its mods. It has no relay dependency. Reduced-motion and data-saving visitors start with the still illustration and can play the recording manually.

## Explore a street

Use the search bar at the top to find transactions, blocks, addresses and Ethereum projects. Each street has its own coin selector beside its live metrics. Open **Data** for recent blocks and chain activity. Click the pending count for the mempool or another pinned reading for its own live window. To browse project categories, select ETH in global search while the Ethereum street is open.

### Monero

Open `/v/xmr` or `/v/ltc-xmr` with an XMR-enabled processor. Identical characters represent private transactions. Select one to inspect its public fee, size and transaction ID or follow it. The XMR search filter also accepts a full transaction or block hash. Recent blocks accumulate during the session.

The explorer preference applies to all four networks. Use `/explorer#xmr`, `/xmr/tx/{hash}` and `/xmr/block/{hash}` for native pages or select external explorers for XMRChain links. The relay may query a public node by hash for older records. Miner transactions and pre-RingCT history are outside this view. Monero has no public address activity page.

The relay streams provisional Monero arrivals over WebSocket using public ZeroMQ notifications. RPC snapshots reconcile the pool every few seconds and serve as the fallback during stream outages. Projected occupancy uses transaction bytes as an estimate against the block weight limit. Confirmed blocks use reported weight. The street shows blocks only when the relay cannot verify a complete pool snapshot.

## Check frame timing

Open [the instrumented street](http://127.0.0.1:5180/v/eth-btc?perf=1) to see browser animation callbacks per second, the longest gap in the last second and a running count of gaps of at least 50 ms. These measure browser responsiveness even when the renderer has a lower FPS cap. In browsers supporting Long Animation Frames, enable verbose console messages and filter for `[street frame]` to see the longest attributed callback. Remove `?perf=1` and reload to turn it off.

Each active pool has its own worker for decoding, validating and reducing feed updates. If workers are unavailable the browser can use the same reducer locally. Bitcoin and Litecoin deltas send removal positions and new IDs back to the page. The Bitcoin worker sends compact row references and block assignments. See the [pool contract](AGENTS.md#relay-protocol) for the detail count and optional parent links.

## Choose a backend

Open Settings → Data → Network feeds → Ethereum → Mempool source. TxStreet Pool is the default streaming feed, built from the PublicNode stream and available PublicNode and Tatum pending snapshots. The browser remembers your choice. TxCity is a separate opt-in feed of up to 3,000 nonce-checked candidates. Its count grows while accounts are checked. If the public list is stale, only live arrivals appear. Values from TxCity are rounded until a transaction lookup returns the original value. Both sources use PublicNode for Ethereum blocks, account checks and gas estimates. See the [mempool audit](MEMPOOL.md).

See [Street Lab HTTP protocol](AGENTS.md#relay-protocol) to add your own source or point Vite at a different backend. Run `npm run check:relay` to check your local relay.

## Explore

- When a pending transaction moves between known projected blocks, the sprite walks out the old rear door and in the new front door. The regular approach pool handles 116 detailed walkers per pane. On a direct child block, the street compares every loaded seat with the actual block and the new projections. Only a change of physical vehicle causes a transfer. Each displaced transaction exits through the rear, walks to its new vehicle or queue position, or leaves the scene when it has no known destination. Dense crowds share a bitmap. A missing ID alone never proves confirmation or eviction.

- Select the coin above either street. Choosing the other side’s chain swaps them. Choose **Show only** in either coin menu to focus that street. In a single desktop street, use **Split with** in the same menu to choose the second chain. Share the ordered pair via a v2 URL such as `/v/ltc-eth`. A single street uses `/v/ltc`. On phones a shared pair opens on its first street and choosing a new coin creates a single-street URL. Serve the generated /v/*.html pages at clean URLs. Query parameters are preserved. A hidden chain stays connected while its inspector is open or it has followed items.
- Dark mode is the default. Use the sun or moon in the header for light or dark mode. The browser remembers this across the visualizer, shared pages and character gallery. It is separate from the street theme in Settings.
- Shared pages and floating windows use the same transaction, address and block components. The window width determines when tables collapse to labeled rows. Use **Open full page** in a window for a wider view. Edit the palettes in `src/surfaces.css` and the shared detail layouts in `src/records.css`.
- Use **Share** in any block, transaction or address panel to copy a standalone explorer link. The host must also serve record.html on `/{chain}/block/{hash}`, `/{chain}/tx/{hash}` and `/{chain}/address/{address}` for `eth`, `btc` and `ltc`. Keep `/relay/*` routed to the data service. Links contain only the chain, type and identifier. The receiving browser fetches current details without loading street feeds or the saved desktop. A pending transaction can disappear. Ethereum address pages include recent relay activity, receipt events, code and delegation where available. **Open visualizer** adds the interactive street. That action opens the same item on a single street. Localhost links work only on the machine running the app.
- Focus the search bar with Ctrl/Cmd+K or `/`. Find a transaction, block, address or Ethereum project across ETH, BTC and LTC. Prefix matching is local. Submitting a lookup or restoring a visible inspector can send the identifier through the relay to a public provider.
- Choose a height in **Data → Blocks** to inspect a confirmed block. **View more** expands the list in place. Load up to 12 linked blocks in groups of four. The menu fills missing history from the relay on demand. Use **Stats** inside a block for its fee breakdown. **Following** appears when the block contains a followed transaction or address. Address windows show native balances. Ethereum activity covers direct calls in the observed inventory and up to 12 session blocks. BTC and LTC can return up to 25 recent rows. The relay also supports explicit older block requests.
- The two shop windows have four panes. One lights for any matches, two at 1%, three at 5% and four at 15%. A unique leader with four lights and at least three matches gets a marquee. Its bulbs sweep every 1.35 seconds while it holds the lead and stay steady when motion is disabled. Hover for the fraction of the observed pending inventory on Ethereum, the pending rows with known fees and sizes on Bitcoin, or the last block when labeled. Litecoin provides no project attribution. The shop display uses the complete available inventory even when the street draws fewer transactions.
- In a block map, the first transaction starts at the upper left. Confirmed maps follow inclusion order. Projected maps start with the highest effective fee rate, preserving forecast order for ties. Use the arrows below the map or the arrow keys to follow the exact sequence. Each region contains a consecutive group. Filters dim unrelated tiles without rearranging the map.
- From the live stop, scroll up again or pull down deliberately to see confirmed blocks. Each one crosses the illuminated confirmation line and stops on the same road. The check mark shows its confirmation count. Hover its information panel for the peak rate. **Back to live** returns to the live stop.
- In split view, move over the road and click the chain mark midway down the center stripes. It links or unlinks wheel and touch scrolling. The last street you scrolled sets the position. The shorter street continues as empty road. The choice is saved locally. The control is also keyboard accessible.
- Hover a vehicle frame for its block height and estimated transfer cost in USD. The next block matches the traffic light. Other blocks use their median rate for 21,000 gas or 140 vB at the current exchange rate. Missing or stale quotes show a dash. Hover an individual transaction to see its ID, rate and size. Click to inspect it.
- Use **↗** to detach Stats, Blocks or Transactions. The header defaults to confirmed TPS and Pending, with up to two readings visible at a time. Select either to open its chart. Saved pins take precedence. The pin icon adds a header reading with a live sparkline. The chart icon opens a resizable history window. Pending charts use the selected source only.
- Ethereum animates up to 3,000 pending transactions. Visible block maps keep their full rosters. Hover Pending to compare the street and pool counts. The street considers recent bids within six maximum base fee drops and normally filters underpriced bids after 15 minutes. For forecasted bids with verified nonces, a current TxStreet Pool snapshot handles that expiry using renewed evidence. The one-day street cutoff still applies. Actual boarding still requires an affordable block and consecutive nonces. The street takes them in projected inclusion order, then fills remaining places by effective tip. Block gauges and inspectors use the full forecast. Search and pending counts use the full observed inventory. The rendering limit does not reduce relay traffic.
- Pending Ethereum character sizes are relative to the pool’s median estimated gas use. Forecast tiles and occupancy use the same estimates. The transaction window shows the original gas limit alongside the estimate and its basis. Confirmed transactions show receipt usage when available.
- Click **Pending** on Ethereum to filter by fee cap below the next base fee, a blocked earlier nonce, or a limit too large for a block. Each projected block recalculates the next base fee from estimated gas use. The forecast assumes no further arrivals. An empty slot preserves the correct height when a later fee drop would admit more transactions. The filters explain next-block eligibility even if a transaction can board later. Real arrivals and new heads update the forecast.
- Run `node scripts/gas-audit.mjs` with the relay running to compare prediction errors against later receipts in memory. It measures gas consumption, not ordering or inclusion. The estimator never fetches a per-transaction simulation.
- Click a vehicle frame to inspect its future block number. The window stays at that height and loads the confirmed record when available. Every Bitcoin block on the street has an individual transaction roster. Litecoin currently shows estimated capacity.
- When a roster is known, each character walks to its destination inside the vehicle and changes into a fee-colored tile. The animation reverses on exit. Confirmed blocks keep their maps. Turn off **Transaction maps inside buses** in Settings → Display to use seated characters. The projected block window offers a map when the street cannot show the complete roster or when reviewing the opening forecast.
- Hover over a transaction portrait or focus it with the keyboard to find it on the street. The marker tracks it on foot and magnifies its seat in a projected block. Windows covering the marker fade until you leave the portrait, then the prior view returns. A transaction missing from the live scene has no marker. Click the portrait to rotate it.
- Follow a transaction to add a star and status to its taskbar item. Click the item to focus, minimize or restore it. Closing the window keeps the follow. The target control locates pending activity. Click the star to unfollow without closing the inspector. More searches hidden items and all open windows. A transaction outside the current inventory triggers a provider lookup when opened. A failed lookup leaves any last observation visible.
- Drag a title bar, resize from any edge or double-click to maximize. With the handle focused use F2 to rename, arrows to move and Shift+arrows to resize. Escape closes the front window. Saved window targets, names, order and bounds are local to this browser. Confirmed blocks can be recovered from IndexedDB. Live views reconnect after a refresh.
- Settings → Display controls projected block limits, open roofs, movement and the Default, Holiday and Matrix themes. Settings → Data shows feed health. Settings → Mods opens the mod library and shows active mod controls. Use Mods → Create for agent prompts. See [Ethereum coverage](ETH-COVERAGE.md).

## Explorer data

- Choose **Map** in a confirmed block and select a cell to inspect the transaction. Map area uses virtual bytes or gas used when every receipt is available, otherwise the gas limit. Category counts are matching transactions. Search and category filters carry between list and map. CSV exports all matching block rows in base units.
- Open an ETH receipt and switch between **Event order**, **User operations** and **Net by address** when available. The net view sums fungible transfer logs per contract and address. It excludes native balance changes, fees, approvals and NFTs. Open the raw logs to check event evidence.
- BTC and LTC inputs link to previous transactions. Outputs link to observed spending transactions. Expand **Unspent outputs** on an address to request the provider list. Counts can differ because confirmed totals exclude pending changes.
- The Go relay starts without credentials. Optionally supply `ETHERSCAN_API_KEY` in the relay process environment and restart it to enable paged ETH history. Never put it in a Vite variable, URL shared with visitors, or committed file. Only an opened indexed tab sends an address to Etherscan. Check provider terms, redistribution rights and usage before public launch.
- See [explorer coverage and hosting](EXPLORER.md) and the [wire contract](AGENTS.md#relay-protocol). Current captures show a [block map](design/explorer-block.png), [token flows](design/explorer-flows.png) and [Bitcoin outputs](design/explorer-outputs.png).

## Data, art and motion

The street uses a top-down cutaway and layered paper scenery. [Current character sheet](design/characters-v2.png). [Design studies](design/arcade.md) and [angled view](design/viaduct.md) are visual references. The renderer draws the actual labels, counts, paths and occupants from the selected feed.

- `src/market.mjs` keeps up to 18 project slots based on follows, pending and recent direct activity and known projects. The directory can contain many more. `src/storefront.ts` paints cached facades, `src/marketSigns.ts` places allowed logos and `src/boulevard.ts` updates activity panes, doorway light, live routes and vehicles. Keep entrance, slot and mirrored hit targets aligned.
- `src/crowd.mjs` and `src/traffic.ts` coordinate journeys and overlapping walkers. `src/encoding.mjs` maps effective ETH tips or UTXO fee rates to pace and priority when known. ETH also enforces nonce ordering. Gas or virtual size controls scale. ID-only feeds lack those fields. The animation is illustrative and cannot predict confirmation.
- Open **Settings → Display → Character gallery** or visit `/characters`. Enter any 64-digit transaction hash, rotate the preview, shuffle the examples or cycle a guest’s 36 variants. Mix changes only the gallery preview. The benchmark reports the median CPU drawing time of five warm runs for 2,000 tiny seats, excluding GPU uploads and other street work.
- [TxStreet Characters v2](characters/README.md) is a standalone package shared by the gallery, street, seats and transaction pages through `src/passengerV3.mjs`. All links use the new art. Visit `/characters#rare` to browse the rare cast. There are 288 cuts, 72 expressions, 72 accessories, 32 outfit details, 12 gaits and 150 rare characters. Overall rarity remains 600/65,536 (about one in 109). Small seats omit fine details. Use chain and full transaction ID for selection.
- `src/boulevardPeople.ts` reuses pages of vector-drawn heads and bodies, with separate moving feet. `src/boarding.mjs` computes the aisle walk and destination. `src/cabin.ts` paints seated transactions as one cached layer while moving transactions retain their sprites. `src/seating.mjs` picks the last visible opaque pixel. `src/fleet.mjs` controls motion and spacing.

## Project attribution

The [registry](AGENTS.md#relay-protocol) combines curated entries in `relay/contracts.json`, the [Uniswap default token list](https://github.com/Uniswap/default-token-list) and optional observed contracts. Curated names take precedence. Observed labels and metadata can be unverified. A direct destination, method selector or project logo cannot establish authenticity, nested calls or successful transfers. BTC storefronts group provider flags for Taproot, inscriptions and OP_RETURN. Litecoin Space shows pool and block activity without inferring a project of origin. Global search includes these activity categories, single and grouped Ethereum projects, and shops declared by enabled network mods.

### Beta snapshot cache

The two Pages Functions routes in public/_routes.json serve the initial ETH and BTC inventories on txstreet-beta.pages.dev. The function caches successful public JSON locally at each Cloudflare edge for 5 seconds (ETH) or 15 seconds (BTC). The browser checks the seed cursor against the live relay before display. A failed seed falls back to the normal live subscription. Custom feeds, local builds and subsequent updates bypass the edge. Deploy from this checkout with Wrangler so it includes functions/ alongside dist. Check X-Snapshot-Cache for MISS then HIT within one edge location. Worker requests count toward the account quota even on hits.

### Deploying with open tabs

After building, archive the clean dist/assets directory under a unique release ID outside dist. Run `node scripts/retain-assets.mjs <previous-assets-directory> <second-previous-assets-directory>` before uploading dist. Use only trusted clean builds of the same site. Retaining the last two sets of hashed chunks lets older tabs load the compiler and mod settings without mixing builds. Avoid retaining a release withdrawn for a security problem. Keep the archives separate from the upload so retired files age out. A tab older than the retained assets may need a refresh.

### Reviewed registry

The beta also caches /snapshot/reviewed for three seconds. Active ETH views use the existing observation requests to detect a reviewed revision, including on a 304. Without fresh notices, visible subscribers make conditional reads every five seconds. A validated snapshot updates house membership, directory labels, colors, links and routing in one turn. Existing slots can stay held while a pointer is over the street directory. The bundled relay/contracts.json and relay/projects.json provide offline defaults. Only reviewed entries assign houses and links. Token lists and observed metadata cannot supply these fields.

### Play links

[Play Destruction on the beta](https://txstreet-beta.pages.dev/v/eth-btc?play=destruction) or use **Mods → Discover → Copy play link**. A link from a street preserves the built-in single or split view. The standalone library defaults to Ethereum and Bitcoin. The game starts for this visit only. Exit with × or Escape to return to the street. Reloading the play URL starts a new session.

Only games bundled with the site that opt in through the SDK's play callback can launch this way. A link cannot install code, enable a pasted extension, fetch a repository or change saved approvals. Paused mods, conflicts and safe mode take precedence.
