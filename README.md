# Arclune contracts

The Solidity contract behind the Launchpad of [Arclune](https://arclune-apps.vercel.app), which runs on Robinhood Chain.

Arclune deploys no contract of its own. `ArcluneToken` is deployed by each creator from their own wallet, and the token
starts its own Uniswap v4 pool in its constructor. Nothing in this repository is a registry, a factory or a proxy that
Arclune controls. The contract can be rebuilt from the source in this repository byte for byte (see
[Reproduce the build](#reproduce-the-build)).

## ArcluneToken

A plain ERC-20 with a fixed supply.

| Property | Value |
| :--- | :--- |
| Supply | 1,000,000,000 tokens with 18 decimals, all minted to the creator in the constructor |
| Owner | None. There is no owner, no admin and no upgrade path |
| Minting | None after deployment |
| Tax, blacklist, pause | None |
| `creator` | The wallet that deployed the token (immutable) |
| `pair` | The asset the launch pool is paired with, `address(0)` for native ETH (immutable) |
| `meta` | A small JSON string for display: `{"about": "...", "image": "https://..."}` |

### Constructor

| Argument | Meaning |
| :--- | :--- |
| `name_`, `symbol_` | Token name and symbol |
| `meta_` | The display JSON above |
| `pair_` | The pair asset of the launch pool |
| `sqrtPriceIfToken0` | Start price (`sqrtPriceX96`) when the token sorts as `currency0` |
| `sqrtPriceIfToken1` | Start price when the token sorts as `currency1` |

The token address is only final at deployment, so both prices are passed and the constructor uses the one that fits the
token's real position in the pool key.

### Launch pool

The constructor calls `initialize` on the Uniswap v4 PoolManager
(`0x8366a39CC670B4001A1121B8F6A443A643e40951`, the same address on Robinhood Chain mainnet `4663` and the development
network `46630`) with this pool key:

| Field | Value |
| :--- | :--- |
| `currency0`, `currency1` | The token and `pair_`, sorted by address |
| `fee` | `10000` (1%) |
| `tickSpacing` | `200` |
| `hooks` | `address(0)` |

Initializing the pool in the constructor means nobody can initialize it first at another price between the deployment
and the moment the creator opens the pool.

### Permit2 allowance

The constructor gives the creator's Permit2 allowance (`0x000000000022D473030F116dDEE9F6B43aC78BA3`) the maximum
value, so opening the pool needs no separate approve transaction. The creator can revoke it at any time with
`approve(PERMIT2, 0)`.

### Events

| Event | When |
| :--- | :--- |
| `Transfer`, `Approval` | The ERC-20 events. The constructor emits them for the mint and for the Permit2 allowance |
| `ArcluneLaunch(creator, pair)` | Once, at the end of the constructor. Explore searches the chain for it |

## How Explore checks a token

Any contract can emit `ArcluneLaunch`, so the event alone proves nothing. Explore lists a token only when its runtime
bytecode is `ArcluneToken`:

1. Read the code of the token address.
2. Zero the two immutable slots (`creator` and `pair`), which differ per token.
3. Compare the length and the SHA-256 of the result with a known build.

`artifacts/ArcluneToken.json` holds the current build. `artifacts/ArcluneToken.legacy.json` holds earlier builds, so tokens
launched before an update stay listed. The same check is available as a command in
[Arclune-apps/verify](https://github.com/Arclune-apps/verify).

| File | Contents |
| :--- | :--- |
| `src/ArcluneToken.sol` | The source |
| `artifacts/ArcluneToken.json` | Compiler, ABI, creation bytecode, masked runtime length, immutable slots, masked runtime SHA-256 |
| `artifacts/ArcluneToken.legacy.json` | The same fields for earlier builds, as a list |

## Build and test

Needs Node 20 or later.

```bash
git clone https://github.com/Arclune-apps/contracts
cd contracts
npm ci
npm test        # 7 tests: the rebuild matches the artifact and the ABI has no owner, mint, burn, pause, blacklist or tax function
```

## Reproduce the build

Compiler `solc 0.8.26`, optimizer on with 200 runs, EVM version `cancun`. No Foundry is needed: the script uses `solc-js`.

```bash
npm ci
npm run reproduce
```

```
compiler  0.8.26+commit.8a97fa7a.Emscripten.clang
sha256    fc38c4fa75c8f96eccc1ad09ea251d8ebda65031eae9c9937246ec1348629cd7
match    bytecode
match    abi
match    runtimeLength
match    immutables
match    maskedRuntimeSha256
Reproduced: the source builds to the artifact.
```

The script exits with `0` when everything matches and `1` otherwise. `npm test` runs the same comparison and checks that the
ABI has no owner, mint, burn, pause, blacklist or tax function.

## Chains

| Network | Chain ID |
| :--- | ---: |
| Robinhood Chain | 4663 |
| Robinhood Chain development network | 46630 |

## Related

- [interfaces](https://github.com/Arclune-apps/interfaces): the ABI and the contract addresses
- [docs](https://github.com/Arclune-apps/docs): how the Launchpad and Explore work
- [verify](https://github.com/Arclune-apps/verify): checks that an address is an Arclune token from your own machine

## License

MIT
