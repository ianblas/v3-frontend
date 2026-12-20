# V2 → Street Lab capability map

Reference paths are under ../txstreet/src/components. Target the ETH and BTC pair first. Keep the current v3 interface. An observed block and a pending pool are different views. Do not infer waiting time or priority from the animation.

| V2 reference | Available in the lab | Remaining work and acceptance test |
|---|---|---|
| street-controller.js and street.js | Two canvases, mobile chain switch, up to 116 visible waiting transactions per street, ID-derived cutout sprites, clickable people, scrollable projected fleet, brake lights and coordinated departure | Camera follow from person to seat, block catch-up across hidden tabs. Check camera position during chain changes. |
| blocks.js and utils/index.js | Latest observed block per chain, 12 session observations per chain, basic same-height replacement and parent check, confirmed roster in a separate window | Durable ordered stream, contiguous backfill, full fork rollback, stale-source handling and finality. Use the architecture replay fixtures before switching to TSP. |
| streets/ethereum.js and bitcoin.js | ETH gas and receipts when available, BTC virtual size and weight, real fee labels and size mapping, full pending inventories and shared WebSocket updates, Bitcoin first-bus membership and fee data, projected base fee and sender nonce ordering | Later Bitcoin rosters, explicit eviction reasons, BTC package dependencies, replacements, SegWit trailer and projected packing. Unsupported means blocks only. |
| vue/Block, Transaction, Search, Address, Following | Explorer lists, sortable rates and sizes, exact native amount strings, ETH address filtering in the pool and blocks, pending-to-confirmed inspection, BTC inputs and outputs on demand, cross-chain hash and address search, native balances, combined follow and window taskbar, named resizable windows and local workspace restoration | Watch notification lifecycle, BTC address monitoring, cross-block address activity, decoded transfers, full detail deep links. No silent submission of saved addresses. |
| vue/Statistics and config.js | Current public node and network estimates distinct from block data. Block capacity, rate distribution, fees, producer and local block list | Retained historical charts, fiat conversions, chain-specific metrics, custom statistics and editable signs. Distinguish node observations from network-wide statistics. |
| Houses, mall.js and tx-follower.js | Dynamic Ethereum market and project directory, optional observed labels and logos, direct calls, recent activity and BTC flag-based shops. | Restore full plugin registry, wiki, rollups, attribution and specialized animations. Direct calls alone cannot identify all token transfers. |
| game-objects, vue/Settings, CharacterSelect and Connect | Cutaways and live projected block maps for known members, Matrix and winter streets, walking animation toggle, FPS setting, saved preferences, creative JSON rules | More physics and effects, resolution and anti-alias settings, sound and accessibility preferences, locale selection, NFT and wallet features, character picker. Treat wallet integrations as opt-in modules. |
| Other streets | Litecoin blocks, ID inventory, aggregate forecasts, address and transaction lookups | BCH, LTC with MWEB, XMR, ARBI and other extensions need their own data and visual parity fixtures. |

## Order of work

1. Measure long-running stream reliability, resync costs and public redistribution terms for both feeds. Use blocks only when the pending feed is down. Follow the source gates in ../architecture/delivery.md.
2. Calibrate gas and fee estimates. Compare predictions with actual ordered membership, including unobserved passengers and reverted execution.
3. Add a follow camera and rear-door reassignment. Verify large-block performance on a phone, not only headless desktop Chrome.
4. Reintroduce the feature families above with their own fixtures and Settings controls. Keep the two data sources independent of all rendering plugins.
