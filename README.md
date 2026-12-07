# crypto-peek

Zero-dependency Node.js CLI to peek crypto prices, momentum, and RSI signals — powered by the free [CoinGecko API](https://www.coingecko.com/en/api).

```
$ crypto-peek bitcoin ethereum solana

COIN          PRICE    24H     7D       30D      RSI(14)  SIGNAL
------------  -------  ------  -------  -------  -------  ----------
BTC Bitcoin   $47,882  +2.23%  -19.21%  -37.15%  59.6     DOWNTREND
ETH Ethereum  $1,469   +0.80%  -9.99%   -34.30%  55.3     DOWNTREND
SOL Solana    $60.89   -2.49%  -13.14%  -31.61%  46.7     DOWNTREND
```

## Output (real run)

```
$ crypto-peek bitcoin solana

COIN         PRICE    24H     7D       30D      RSI(14)  SIGNAL
-----------  -------  ------  -------  -------  -------  ---------
BTC Bitcoin  $47,524  +1.46%  -19.21%  -37.15%  56.5     DOWNTREND
SOL Solana   $60.39   -3.80%  -13.14%  -31.61%  43.9     DOWNTREND
```

## Usage

```sh
node cli.mjs                    # top 20 coins by market cap
node cli.mjs bitcoin solana     # specific coins (names, symbols, or ids)
node cli.mjs --limit 10         # top N coins
node cli.mjs --json             # raw JSON output
node cli.mjs --no-sparkline     # skip the RSI fallback fetch (fewer API calls)
```

Requires Node.js >= 18 (built-in `fetch`). No dependencies to install.

## Features

- **Prices & momentum**: live price, 24h / 7d / 30d change in USD.
- **RSI(14)**: computed from hourly closes over 7 days (Wilder smoothing). Automatically falls back to the `market_chart` endpoint when the free tier omits `sparkline_7d`.
- **Signal labels**: `OVERBOUGHT` / `OVERSOLD` / `UPTREND` / `DOWNTREND` / `NEUTRAL`.
- **Rate-limit aware**: retries with `Retry-After` on HTTP 429.
- **Fully tested**: `npm test` runs 6 unit tests on the pure logic (`lib.mjs`).

## Project layout

| File | Purpose |
|---|---|
| `lib.mjs` | Pure functions: formatting, RSI, signals, table rendering |
| `cli.mjs` | Argument parsing + CoinGecko fetching |
| `test.mjs` | `node --test` unit tests |

## License

MIT
