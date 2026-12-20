# TxStreet v3 working notes

## Decisions

- Ship the lightweight public launcher and interactive explorer together. Load the live renderer only on street routes. Preserve the playful street, independent passenger paths, projected buses and live block departures.
- Use live data only. Default to the provider’s full pending inventory or blocks only. TxCity is an opt-in exception with an explicit coverage limit. The visible crowd is bounded. Never infer confirmation from disappearance or give a projected bus an invented roster.
- Make the street a workspace. Keep windows linked by chain, transaction ID and block hash. Preserve selections while the street advances. Keep source, observation time and estimates visible.
- Target local development plus a shared relay well below $100/month. Measure before making cost or reliability claims. No keys in public bundles.
- Keep the APIs usable by alternative frontends and AI-assisted forks. A clean protocol break is acceptable with migration instructions and a migration prompt.

## Working today

Ethereum and Bitcoin streams, Litecoin snapshots, pair selectors, a movable window stack with a taskbar, transaction inspection, filters and comparison with the next observed block. See [README](README.md) for the limits of each feed and [PARITY](PARITY.md) for the v2 audit.

## Proposed next steps

1. **House activity.** Open a live house window listing pending calls and recent confirmed results for the same contract. Link filters to passengers, bus rosters and the block explorer. Show the contract address and source next to every label. Give heavily used unknown destinations a review queue.
2. **Shared labels.** Extend the chain-scoped registry with reviewed protocol deployments, aliases, proxy upgrades and block ranges. Keep project, action and assets separate. A swap can involve one router and multiple tokens. Use known ABIs for intent, then receipts and logs for actual effects. Preserve evidence, conflicts and unknowns. Never grant a house based on a token symbol alone.
3. **Reusable data modules.** Publish versioned schemas and fixture tests for inventories, exact rosters, aggregate forecasts, labels, decoded actions and confirmations. Allow separate providers per module. Match chain and block hashes before joining data. Ship a migration guide for forks.
4. **Workspace features.** Compare two saved projections for the same chain, pin a transaction across windows, save layouts and share a view without leaking private watchlists.
5. **Public readiness.** Measure feed gaps, reorg recovery, bandwidth, rate limits, attribution and data redistribution terms. Verify the hosted cost target before deployment.

## Post-launch ideas

### My Street

Deferred until the public launch is running smoothly. No work is scheduled.

Let visitors choose a character locally and follow their transactions from the pending pool through block confirmation. An optional wallet connection could add the active address to the watchlist. Later, visitors could verify wallet ownership to show their character to everyone or unlock NFT characters.

Keep the explorer and street usable without a wallet or profile service. Preserve the existing hash-based characters as the default and keep watchlists private.
