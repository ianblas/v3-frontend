# TxStreet explorer gap analysis

This compares the running Street Lab with public Etherscan documentation, mempool.space’s open source application and their documented data interfaces. It is a build backlog. Some features depend on paid data, service configuration or account access. Interface support alone does not establish public availability or redistribution rights.

## Current implementation against the inventory

The 126 numbered entries below are the original comparison baseline. This update takes precedence over the earlier gap labels. See [wire contract and limits](AGENTS.md#explorer-extensions-to-street-lab1).

| Inventory | Working now | Remaining scope |
| --- | --- | --- |
| 6, 9, 11, 97–98 | Shared block pages, searchable confirmed maps, overlapping activity categories, matching transaction CSV and measured gas area when complete | Saved cross-window predicates, custom columns and coordinated highlights |
| 18–23, 26–30, 63 | Raw input, typed transfer and approval events, ERC-721 and ERC-1155 IDs, ERC-20 net flows, operation sender, paymaster and cost, delegation targets, exact execution and blob fees, inclusion depth | Verified ABI decoding, traces, verified EntryPoint identity, canonical finality and historical delegation changes |
| 24, 33, 43, 57 | Direct address activity and matching receipt logs in a rolling window. Optional indexed transactions, internal calls, ERC-20 and ERC-721 history | Deep history, full trace trees, historical balances and complete holder indexes |
| 71, 74–75, 81, 89–90, 94 | BTC/LTC parents, spend links, output list, address deltas, explicit replacement signaling, script categories and exact fees | Reliable replacement history, fee package graph and long-range balance series |
| 103, 105, 126 | Account and network menus, fee estimates by deadline where supplied, refresh and provider-aware errors | Long-term metrics, service health history and quotas |

### Hosting recommendation

Keep the public directory static. Keep the read-only Go API for the interactive explorer. Start with the existing keyless feeds and optionally the [Etherscan Ethereum account endpoints](https://docs.etherscan.io/api-reference/endpoint/txlist) for history. An API key is optional. Check [provider quotas](https://docs.etherscan.io/rate-limits) and redistribution terms before enabling public access. The relay does not purchase capacity. Start with a $25 monthly infrastructure target and an alert at $40, subject to real traffic measurements. Budget egress separately. For example, 10,000 cold starts at 8 MB per inventory would transfer about 80 GB before compression and deltas. Measure transferred bytes, cache hit rates, 429s, head lag, reconnects and concurrent subscriptions before choosing a plan.

A node validates the chain and provides one vantage on pending traffic. An index maps entities and events to searchable history. The [mempool backend](https://github.com/mempool/mempool/blob/master/backend/README.md) can use an Electrum or Esplora index. [Geth archive mode](https://geth.ethereum.org/docs/fundamentals/archive) supports historical state queries. Neither alone supplies every portfolio, label, replacement or bridge correlation. Start a small persistent event index only when users need history beyond the rolling window or provider limits interfere. Key observations by chain, block hash, transaction hash and log index. Store canonical parent links and roll back affected rows on reorg. Add independent nodes if control, trace access or sustained rate limits justify the operational cost.

### Data to add next

1. **Account-level journeys.** Connect [user operations](https://eips.ethereum.org/EIPS/eip-4337) to verified EntryPoint deployments, bundlers and paymasters. Keep execution success separate from bundle inclusion. Track [delegation](https://eips.ethereum.org/EIPS/eip-7702) before and after execution with block-pinned state.
2. **Rollup costs and settlement.** Link [blob hashes](https://eips.ethereum.org/EIPS/eip-4844) to batch submitters, rollups, L2 ranges and settlement checkpoints. Show attribution source and confidence. A blob alone does not identify the rollup.
3. **Intent and bridge timeline.** Separate origin deposit, quote, solver fill, destination receipt, settlement and refund. Require a matching order or message ID. Do not correlate on amount and timing alone.
4. **Stablecoin movement.** Split mint, burn and transfer by issuer contract and network. Exclude self-transfers from aggregate volume, label bridge wrappers and keep native fee and token amounts separate.
5. **Bitcoin packages.** Combine parent and child fees, replacement observations, miner selection and missing coverage. Preserve individual source timestamps. Do not label a disappeared transaction as replaced without evidence.

## What already works

- [Search](src/GlobalSearch.svelte) handles ETH, BTC and LTC. It matches local prefixes and project names and submits explicit heights, hashes and addresses. [Address windows](src/Address.svelte) show native balances, selected provider activity and recent observed rows.
- [Transaction windows](src/Lookup.svelte) recover individual IDs. [Block windows](src/Explorer.svelte) have tables, filters, ordering and stats. [Mempool windows](src/PoolDrawer.svelte) have live projections, [a zoomable map](src/BusInterior.svelte), a starting snapshot and direct-child comparison.
- [Standalone pages](src/SharedPage.svelte) open shared transaction and address links without starting the visualizer. The same item opens in a street with one click.
- [Workspace](src/App.svelte) supports movable, resizable, named, restorable windows, a combined taskbar and follows. The [market](src/market.mjs) attributes direct calls and provider flags. The [protocol](AGENTS.md#relay-protocol) supports interchangeable sources behind a relay.
- The relay observes one provider’s pending inventory at a time. ETH, BTC and LTC have different detail levels. A full inventory of IDs does not supply every transaction’s fee, route, address or projected membership. Keep blocks-only mode for incomplete inventories. Preserve unknowns for missing annotations.

## First six releases I would build

| Order | Deliverable | Completion test |
| --- | --- | --- |
| 1 | One selection shared by windows | Select an address, project or fee range once. Highlight matching IDs in the street, projection, confirmed map and list. Show matched and unknown counts separately. Clear in one action. |
| 2 | Confirmed block map and audit | Reuse the map for confirmed blocks. Compare the last forecast before a linked head to the actual roster. List overlaps, unseen inclusions, misses and absent coverage. Invalidate comparisons across gaps or reorganizations. |
| 3 | Transaction timeline | Distinguish first observed, projected, included, replaced with evidence, lost observation and reorg. Show source and time at each step. A disappearing ID alone never marks a failure. |
| 4 | Bitcoin package inspector | Trace a spend to its input, show spent outputs, parents, children, package rate and replacement differences. Choose any node to open a second inspector. |
| 5 | Ethereum action receipts | Preserve logs on demand. Decode transfers, approvals and swaps with raw evidence alongside. Show the contract called separately from tokens moved and the application inferred. |
| 6 | Saved investigations | Save filters and linked windows, export exact rows, copy a redacted investigation link and generate an agent prompt containing data definitions. Exclude follows and private labels by default. |

## Reading the inventory

**Gap** means the capability is absent. **Extend** points to a usable starting feature above. **API** labels a data or developer capability, including upstream Esplora primitives. Each proposal is TxStreet-specific. References before each table identify the external evidence.

**First** fits the first six builds. **Next** adds useful independent modules. **Later** depends on broader coverage. **Optional** belongs in a separate opt-in integration. **Local** runs on existing browser data. **Relay** needs bounded observation or request handling. **Provider** needs an additional upstream capability. **Index** needs durable history, preferably supplied by an outside backend. These are engineering estimates, with no assumed provider plan or cost guarantee.

## Search, filters and the workspace

See Etherscan’s [search](https://info.etherscan.com/optimized-search-bar/), [advanced filters](https://info.etherscan.com/advanced-filter/), [preferences](https://info.etherscan.com/site-settings/), [watch list](https://info.etherscan.com/watch-list/), [cards](https://info.etherscan.com/cards/) and [2025 features](https://info.etherscan.com/25-etherscan-features-in-2025/).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 1 | Search by entity type | Extend | First | Local | Add token, NFT, project, address and contract filters alongside the network picker. |
| 2 | Recent searches | Gap | Next | Local | Opt-in device history with clear and pause actions. |
| 3 | Name resolution | Gap | Next | Provider | Resolve names and reverse records on a selected chain. Display the underlying address. |
| 4 | Cross-chain address view | Extend | Next | Provider | Group balances and activity for a compatible address by network. Keep unrelated same-text identifiers separate. |
| 5 | Address and project previews | Extend | First | Local | Preview known labels and activity on hover, focus or long press without opening another window. |
| 6 | Compound filters | Extend | First | Local | Intersect direction, entity, method, status, value, fee and time. Apply to observed records first. |
| 7 | Saved filters and presets | Gap | First | Local | Save a view such as reverted swaps above a chosen fee. Explain each active condition. |
| 8 | Topic and event filters | Gap | Next | Provider | Search logs by contract and indexed topic, retaining the positional arguments. |
| 9 | Filter summary statistics | Extend | First | Local | Show matching totals, distinct senders and fee distribution. Keep denominations separate. |
| 10 | Custom table columns | Gap | First | Local | Show, hide and reorder fields per chain and window. |
| 11 | Filtered CSV exports | Gap | First | Local | Export exact units, IDs, scope, source and observation time. Escape spreadsheet formulas. |
| 12 | Private name tags and groups | Extend | Next | Local | Extend window aliases to device-local labels reused everywhere an entity appears. |
| 13 | Public entity labels | Extend | Next | Provider | Attach source, link, category and correction workflow to public records. |
| 14 | Watch alerts | Extend | Next | Relay | Filter incoming and outgoing events by asset and value. Start with on-device alerts while the app is open. |
| 15 | Display preferences | Extend | Next | Local | Remember age versus UTC, units, decimal precision, locale and advanced fields. |
| 16 | Low-value transfer filtering | Gap | Next | Local | Hide zero-value token events by choice. Preserve counts and a reveal option. |
| 17 | Partner cards | Extend | Next | Local | Give registered modules a typed data input and an inspector slot. Require an explicit choice before remote lookups. |

## Ethereum transaction forensics

See [transaction actions](https://info.etherscan.com/transaction-action/), [Ethereum transactions](https://info.etherscan.com/understanding-an-ethereum-transaction/), [2024 features](https://info.etherscan.com/24-etherscan-features-in-2024/), [2025 features](https://info.etherscan.com/25-etherscan-features-in-2025/), [ERC-4337](https://info.etherscan.com/what-is-erc4337/) and the [API catalog](https://docs.etherscan.io/llms.txt).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 18 | Plain-language action summary | Extend | First | Relay | Separate requested method from observed outcome. Link each decoded assertion to supporting data. |
| 19 | Raw input and method decoding | Extend | First | Provider | Fetch input on demand, resolve the ABI and expand nested tuples, arrays and multicalls. |
| 20 | Typed receipt logs | Gap | First | Relay | Expose log index, emitting contract, topics, raw bytes and decoded values behind a disclosure. |
| 21 | ERC-20 movements | Gap | First | Relay | List all transfer legs with exact integer amounts, decimals and mint or burn endpoints. |
| 22 | NFT movement decoding | Gap | First | Relay | Handle ERC-721 ownership transfers and ERC-1155 single and batch IDs independently. |
| 23 | Token flow diagram | Gap | First | Local | Draw a graph from decoded events. Group by asset, preserve log order and link each node to a window. |
| 24 | Internal calls and value transfers | Gap | Next | Provider | Use trace-capable sources on selected transactions. Show call depth, delegate calls and failed branches. |
| 25 | Revert details | Extend | Next | Provider | Display panic codes, custom errors and proxy implementation context when available. |
| 26 | Transaction type and envelope | Extend | Next | Relay | Expose type, chain ID, nonce, access list, input length and gas limit with raw JSON. |
| 27 | Fee reconciliation | Extend | First | Relay | Break exact charges into burn, priority fee and applicable blob fee with a missing-fields state. |
| 28 | Inclusion depth and finality | Extend | First | Provider | Show head distance and separate safe and finalized checkpoints. Handle displaced blocks. |
| 29 | Account abstraction | Gap | Next | Provider | Unpack user operations, EntryPoint, bundler, sender, payer and per-operation result. |
| 30 | Delegated accounts | Gap | Next | Index | Show EIP-7702 authorizations, delegate targets and historical changes. |
| 31 | Bridge transfer status | Gap | Later | Index | Correlate origin, message ID, relay and target settlement. Show unresolved transfers without guessing. |
| 32 | Transaction explanation assistant | Gap | Optional | Local | Offer a structured evidence bundle for the visitor’s own agent with explicit redaction and provenance. |

## Ethereum addresses, tokens and NFTs

See [holdings](https://info.etherscan.com/exploring-the-token-holdings-page/), [token tracker](https://info.etherscan.com/token-tracker-page/), [token detail](https://info.etherscan.com/understanding-token-page/), [historical balances](https://info.etherscan.com/token-balance-checker/), [NFT tracker](https://info.etherscan.com/exploring-the-nft-tracker-page/), [NFT details](https://info.etherscan.com/exploring-the-nft-page/), [approvals](https://info.etherscan.com/tokenapprovals) and [address APIs](https://docs.etherscan.io/endpoint-showcase/address.md).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 33 | Complete address history | Extend | Later | Index | Cursor through normal, internal and token activity. State oldest indexed height and gaps. |
| 34 | First funding source | API | Next | Index | Link to the first known funding transfer and describe index coverage. |
| 35 | Native balance history | API | Later | Index | Query balance at a block and chart changes through time. |
| 36 | Address analytics | Gap | Next | Relay | Chart observed incoming and outgoing value, gas spend and counterparties starting with a bounded window. |
| 37 | Token portfolio | Gap | Next | Provider | Show holdings, exact balances and optional quoted values with timestamps and missing prices. |
| 38 | Approval inventory | Gap | Next | Index | Show spender, amount and scope, including NFT operators. Recheck current allowance on demand. |
| 39 | Token directory | Extend | Next | Provider | Browse verified metadata, address, standard, decimals and activity even for projects outside visible stalls. |
| 40 | Supply and market statistics | Gap | Later | Provider | Separate supply, circulating estimates, quoted price, capitalization and volume by source. |
| 41 | Holder rankings and concentration | API | Later | Index | Show balances and supply shares with contract and exchange labels where known. |
| 42 | Historical token balances and supply | API | Later | Index | Compare two heights with exact deltas. Mark rebasing assets explicitly. |
| 43 | Token transfer stream | Gap | Next | Relay | Open live transfer rows from a market stall with sender, recipient and method filters. |
| 44 | NFT collection explorer | Gap | Next | Index | Group token IDs, owners, transfers, supply and collection identity by chain and contract. |
| 45 | NFT item viewer | Gap | Next | Provider | Display sanitized metadata, media fallback, traits, owner and provenance on explicit request. |
| 46 | NFT sales and trades | Gap | Later | Index | Distinguish sales, transfers and bundles from marketplace events. Mark ambiguous consideration. |
| 47 | Validator withdrawals and produced blocks | API | Later | Index | Add address history tabs for consensus rewards and block production. |

## Ethereum contracts and developer tools

See Etherscan’s [contract view](https://info.etherscan.com/explore-contract-address/), [interaction guide](https://info.etherscan.com/how-to-safely-interact-with-smart-contracts-on-the-explorer/), [code reader](https://info.etherscan.com/code-reader/), [verification interface](https://docs.etherscan.io/contract-verification/verify-with-api.md) and [API index](https://docs.etherscan.io/llms.txt).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 48 | Source and compiler viewer | Gap | Next | Provider | Browse verified source files, compiler version, constructor arguments and license. Link to the source provider. |
| 49 | ABI browser | Gap | First | Provider | Search functions, events and errors. Reuse the ABI to decode transaction windows. |
| 50 | Deployment origin | Extend | Next | Provider | Link creator, creation transaction, factory and deployed address in both directions. |
| 51 | Proxy implementation | Gap | Next | Provider | Show the proxy and implementation separately. Use the applicable implementation at the inspected height. |
| 52 | Read functions | Gap | Next | Relay | Build forms from ABI metadata. Run explicit read-only calls with a displayed block tag. |
| 53 | Contract interaction | Gap | Optional | Provider | Isolate wallet-based actions behind a separate installable module with a review step. |
| 54 | Verification submissions | API | Optional | Provider | Link developers to the appropriate verification flow and display its status. |
| 55 | Similar contracts across chains | Gap | Later | Index | Group deployments that match a provider’s verification metadata. Preserve exact addresses. |
| 56 | Code explanations | Gap | Optional | Local | Hand selected verified files and relevant calls to a local agent with source-line links. |
| 57 | Event log API | API | Next | Provider | Allow other frontends to request bounded block ranges by emitter and topics with a cursor. |
| 58 | Agent and command-line tools | API | Next | Local | Expose a read-only tool schema and CLI backed by the same HTTP profile. Return chain, source, time and units. |

## Ethereum blocks, gas and network

See Etherscan’s [block detail guide](https://info.etherscan.com/exploring-block-details-page/), [blob guide](https://info.etherscan.com/what-is-a-blob/), [MEV overview](https://info.etherscan.com/exploring-the-world-of-mev/), [gas API](https://docs.etherscan.io/endpoint-showcase/gas-tracker.md) and [historical statistics](https://docs.etherscan.io/llms.txt).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 59 | Full block header | Extend | Next | Relay | Show roots, fee recipient, timestamp, byte size and extra data. Add previous and next block controls. |
| 60 | Consensus linkage | Gap | Next | Provider | Join execution blocks to slot, epoch, proposer and missed-slot context. |
| 61 | Block reward composition | Extend | Next | Provider | Separate burned fees, tips, consensus rewards and transfers to fee recipients. |
| 62 | Builder and relay information | Gap | Later | Provider | Show delivered payload data and labeled builder payments when sourced. Avoid guessing MEV from ordering. |
| 63 | Blob transactions | Gap | Next | Relay | Add a separate capacity view for blob count, gas, fees and versioned hashes. |
| 64 | Blob contents and retention | Gap | Later | Provider | Open blob metadata or available contents on demand with an explicit retention boundary. |
| 65 | Gas tiers and confirmation estimates | Extend | Next | Relay | Compare suggested tips to the current base fee and observed inclusion bands with a prediction timestamp. |
| 66 | Gas spend rankings | Gap | Next | Relay | Rank contracts by confirmed gas used during a chosen observed interval. |
| 67 | Time to block lookup | API | Next | Provider | Turn a timestamp into the closest previous or next block. Show actual timestamp and offset. |
| 68 | Future block countdown | API | Next | Local | Estimate a target time using observed cadence with uncertainty and a live head check. |
| 69 | Historical fees, load and throughput | API | Next | Relay | Keep fixed-size rolling buckets for fees, failed calls, capacity, transaction count and block intervals. |
| 70 | Long-term supply and price charts | API | Later | Provider | Show supply, issuance, burn and historical prices with source-specific dates and gaps. |

## Bitcoin transactions and spending paths

See mempool.space’s [transaction component](https://github.com/mempool/mempool/blob/master/frontend/src/app/components/transaction/transaction.component.html), [data service](https://github.com/mempool/mempool/blob/master/frontend/src/app/services/api.service.ts) and [application modules](https://github.com/mempool/mempool/blob/master/frontend/src/app/master-page.module.ts). The [Esplora API](https://github.com/Blockstream/esplora/blob/master/API.md) supplies additional lookup primitives.

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 71 | Confirmation progress | Extend | First | Local | Update depth from the observed tip and mark uncertainty after gaps or a competing block. |
| 72 | Lifecycle timeline | Extend | First | Relay | Show provider first-seen, local observation, projected position, replacement, inclusion and later status. |
| 73 | Transaction flow graph | Extend | First | Provider | Turn input and output lists into navigable value-weighted edges. Avoid asserting which output is change. |
| 74 | Output spend status | API | First | Provider | Mark unspent or link directly to the spending input. Preserve unknown on provider error. |
| 75 | Previous output navigation | Extend | First | Provider | Link each input to its funding transaction, output number, amount and script. |
| 76 | Fee package and CPFP | Gap | First | Provider | Show ancestors, descendants and combined fee divided by combined virtual size. Deduplicate shared parents. |
| 77 | Cluster diagram | Gap | Next | Provider | Show connected unconfirmed transactions, their dependency order and a bounded expand action. |
| 78 | Replace-by-fee history | Gap | First | Provider | Capture confirmed conflicts and replacement chains with timestamps, direct links and observed fee changes. |
| 79 | Replacement comparison | Gap | First | Local | Compare inputs and outputs between versions, changed payments, fees and size with stable outpoint keys. |
| 80 | Replacement feed | Gap | Next | Provider | Add a live replacement list with filters for signaling and provider-reported full RBF. |
| 81 | Transaction flags | Extend | Next | Provider | Expose available witness, input and output classifications with explanations. Preserve overlapping flags. |
| 82 | Raw transaction and scripts | API | Next | Provider | Display exact hex, script assembly, witness fields, version, sequences and locktime. |
| 83 | Transaction inclusion proof | API | Later | Provider | Offer downloadable provider proof data tied to the selected block and position. |
| 84 | Cached or displaced transaction | Extend | Next | Relay | Retain the latest observed payload and source after pool disappearance. Link superseding versions if known. |
| 85 | Acceleration status and history | Gap | Optional | Provider | Display verified submission and mining status separately from natural inclusion. |
| 86 | Acceleration checkout | Gap | Optional | Provider | Use an explicit third-party handoff. Keep ordinary transaction inspection independent. |
| 87 | Transaction acceptance test | API | Optional | Provider | Surface backend-reported transaction or package policy results in a developer tool. |
| 88 | Broadcast signed transactions | API | Optional | Provider | Keep submission separate from lookup, disabled in the default read-only client. |

## Bitcoin address and wallet views

See the [address inspector](https://github.com/mempool/mempool/blob/master/frontend/src/app/components/address/address.component.html), [address and wallet data service](https://github.com/mempool/mempool/blob/master/frontend/src/app/services/api.service.ts) and [Esplora address and script interfaces](https://github.com/Blockstream/esplora/blob/master/API.md).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 89 | Received, spent and pending totals | Extend | First | Relay | Expose funded and spent amounts separately for chain and mempool with exact base units. |
| 90 | Unspent outputs | API | Next | Provider | List unspent outpoints, value, height and age. Link each to its transaction window. |
| 91 | Address history beyond 25 rows | Extend | Next | Provider | Load explicit pages with a cursor and distinguish complete history from the latest page. |
| 92 | Balance history graph | Gap | Later | Index | Scrub a balance plot to focus matching transactions and blocks. |
| 93 | Script hash lookup | API | Next | Provider | Open script-derived activity with the network and script bytes visible. |
| 94 | Address and script details | Extend | Next | Provider | Show address type, script template and available Taproot spend information without assuming undisclosed paths. |
| 95 | QR display | Gap | Next | Local | Generate locally for the complete public address with chain name and copy action. |
| 96 | Address groups and wallet view | Gap | Next | Local | Combine an explicit list of watched addresses. Count internal transfers once and avoid sending a bundle to a public service. |

## Bitcoin blocks, fees and projection quality

See the [block page](https://github.com/mempool/mempool/blob/master/frontend/src/app/components/block/block.component.html), [chart modules](https://github.com/mempool/mempool/blob/master/frontend/src/app/bitcoin-graphs.module.ts), [release notes](https://github.com/mempool/mempool/releases), [data service](https://github.com/mempool/mempool/blob/master/frontend/src/app/services/api.service.ts) and [Esplora API](https://github.com/Blockstream/esplora/blob/master/API.md).

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 97 | Confirmed block transaction map | Extend | First | Local | Reuse the projection map with actual membership, area by vsize and color by fee. Keep every ID selectable. |
| 98 | Map overlays | Extend | First | Local | Switch between fee, age, script flags and followed IDs. Give each dimension a legend and unknown color. |
| 99 | Block audit differences | Extend | First | Relay | Keep a timestamped pre-block template. Identify matching, missing and unexpected transactions with a shared selection. |
| 100 | Block health history | Gap | Next | Relay | Chart forecast overlap and source freshness for linked blocks. Avoid attributing motives to a mismatch. |
| 101 | Stale blocks and competing tips | Extend | Next | Provider | Preserve both headers, branch ancestry and invalidated inclusions when an upstream supplies competing views. |
| 102 | Coinbase breakdown | Extend | Next | Relay | Separate subsidy, fees, outputs and miner attribution. Link to the coinbase transaction. |
| 103 | Weight and fee distribution | Extend | First | Local | Plot fee percentiles weighted by vsize and show weight, size and effective utilization. |
| 104 | Raw headers and block downloads | API | Next | Provider | Fetch selected raw data only on demand. Show the block hash and size before downloading. |
| 105 | Fee recommendations by deadline | Extend | Next | Relay | Show priority bands, a fee floor and total spend estimates for a user-selected vsize. |
| 106 | Mempool depth chart | Gap | Next | Provider | Chart total pending vbytes by fee band. Require a real histogram beyond the known first projection. |
| 107 | Incoming transaction rate | Gap | Next | Relay | Graph observed arrivals and vbytes per second. Mark rebases so a new snapshot never creates a spike. |
| 108 | Historical mempool graphs | Gap | Later | Index | Scrub time windows from hours to years with bounded resolutions. |
| 109 | Block-by-date lookup | API | Next | Provider | Open the nearest block for a chosen UTC date with explicit earlier or later semantics. |
| 110 | Historical fiat conversions | Gap | Next | Provider | Separate transaction-time and current quoted values. Support explicit currency and timestamp. |

## Bitcoin mining, Lightning and additional networks

See mempool.space’s [modules](https://github.com/mempool/mempool/blob/master/frontend/src/app/master-page.module.ts), [graph definitions](https://github.com/mempool/mempool/blob/master/frontend/src/app/bitcoin-graphs.module.ts), [routes](https://github.com/mempool/mempool/blob/master/frontend/src/app/app-routing.module.ts), [backend interfaces](https://github.com/mempool/mempool/blob/master/frontend/src/app/services/api.service.ts) and [self-hosting project](https://github.com/mempool/mempool). Some rows describe optional deployments.

| # | Capability | State | Phase | Data | Suggested implementation |
| --- | --- | --- | --- | --- | --- |
| 111 | Pool profiles and share | Extend | Next | Provider | Make a producer clickable. Show recent mined blocks, attribution source and estimated share for the chosen window. |
| 112 | Network and pool hashrate | Gap | Later | Provider | Display time-series estimates with a visible averaging interval. |
| 113 | Difficulty epochs | Gap | Next | Provider | Show current difficulty, period progress, expected adjustment and estimated time remaining. |
| 114 | Mining rewards and fee revenue | Gap | Later | Index | Chart subsidy, fee revenue and fees as a share of rewards by pool and period. |
| 115 | Block size and interval trends | Gap | Next | Relay | Graph weight, time between adjacent observed blocks and capacity. Leave gaps across skipped heights. |
| 116 | Stratum job view | Gap | Optional | Provider | Expose only observed pools and job templates with time and source. |
| 117 | Lightning node search | Gap | Later | Provider | Search alias or key. Link node capacity, public channels and advertised endpoints. |
| 118 | Lightning channel pages | Gap | Later | Provider | Join the public funding outpoint, endpoints, capacity and known close transaction. |
| 119 | Lightning topology | Gap | Optional | Index | Map public nodes by region and service provider with an unknown bucket. |
| 120 | Lightning network statistics | Gap | Later | Provider | Rank nodes by reported capacity and connectivity. Show public network history and its limits. |
| 121 | Liquid asset explorer | Gap | Optional | Index | Add a separate network adapter and registry. Render confidential values as unknown. |
| 122 | Liquid peg monitoring | Gap | Optional | Index | Track linked peg-ins, peg-outs and provider-reported reserves with cross-network evidence. |
| 123 | Test networks | Gap | Next | Provider | Namespace labels, snapshots, follows and caches by network before adding testnets and signet. |
| 124 | Kiosk and clock views | Gap | Next | Local | Offer a frameless screen for the latest block, next projected block and selected statistics. |
| 125 | Embeddable widgets | Gap | Next | Local | Expose a compact block, fee estimate or street with a static configuration URL. |
| 126 | Backend status and developer docs | Extend | Next | Relay | Publish component availability, version, last successful response and example payloads with a conformance runner. |

## TxStreet opportunities beyond the comparison

1. **Linked views.** Each window can publish and subscribe to a named selection of chain-qualified IDs. Let the user freeze one view while a second follows the head. Never broadcast the selection outside the local workspace by default.
2. **Two-source observation.** Compare two complete pending inventories with source names and snapshot times. Show intersection and source-only sets. Disable the comparison when a source lacks a complete base. A combined view cannot prove global completeness.
3. **Activity through the market.** Draw the initial direct call from a project’s doorway. After inclusion, add separate selectable paths for receipt events and nested calls. Resolve addresses against the registry at the applicable block. Keep speculative routes visually distinct.
4. **Open component contracts.** Extend [street-lab/1](AGENTS.md#relay-protocol) with optional capabilities for events, traces, spends, replacement relationships, prices and history. Each record should carry a chain identifier, subject, block reference when applicable, observation time, source, coverage and version. Preserve unknown fields and never treat missing numeric values as zero.
5. **Agent-ready investigations.** Export the selected fields, units, source limitations, compact fixtures and a proposed test. Let a developer ask an agent for a new visualization without needing private server data. Keep executable extensions reviewed at build time.

## Deployment order and operating costs

Start with browser-only selections, exports and maps, then a bounded in-memory relay for timestamps and comparisons. Request details when windows open. Deduplicate identical requests, cap caches and measure transfer volume, upstream calls, peak memory and concurrent clients. Keep long history, archival state, traces and Lightning indexing optional. Link out on a miss. Verify rate limits and redistribution terms before offering public service. The target is well below $100 per month. No traffic model or price commitment is implied.

## Prompt for the first build

> Use AGENTS.md and the explorer comparison. Add one shared transaction selection to the confirmed and projected maps, list and street. Start with fees and project identity. Reuse existing chain-qualified transaction IDs. Preserve Ctrl/Cmd+K search, per-window filters, independent scrolling and source labels. Distinguish nonmatches from missing data. Verify an ETH block with a revert, a BTC aggregate with no roster, a source change and a restored phone workspace. Run the documented checks and report any increase in relay requests.
