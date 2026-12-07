import test from "node:test";
import assert from "node:assert/strict";
import {
  fmtUsd,
  fmtPct,
  changePct,
  rsi,
  signalLabel,
  coinFromMarket,
  enrich,
} from "./lib.mjs";

test("fmtUsd picks sensible precision", () => {
  assert.equal(fmtUsd(47999), "$47,999");
  assert.equal(fmtUsd(1472.4), "$1,472");
  assert.equal(fmtUsd(1.5), "$1.50");
  assert.equal(fmtUsd(0.003456), "$0.003456");
  assert.equal(fmtUsd(null), "n/a");
});

test("fmtPct adds sign on positives", () => {
  assert.equal(fmtPct(2.5), "+2.50%");
  assert.equal(fmtPct(-3.1), "-3.10%");
  assert.equal(fmtPct(null), "n/a");
});

test("changePct computes percentage change", () => {
  assert.equal(changePct(110, 100), 10);
  assert.equal(changePct(90, 100), -10);
  assert.equal(changePct(1, 0), null);
});

test("rsi matches a known series direction", () => {
  // Strictly rising closes => RSI 100.
  assert.equal(rsi([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], 14), 100);
  // Strictly falling closes => RSI 0.
  assert.equal(
    rsi([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 14),
    0
  );
  // Mixed series stays inside bounds.
  const mixed = [44, 44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84,
    46.08, 45.89, 46.03, 45.61, 46.28];
  const value = rsi(mixed, 14);
  assert.ok(value > 0 && value < 100, `expected 0<v<100, got ${value}`);
  // Not enough data.
  assert.equal(rsi([1, 2, 3], 14), null);
});

test("signalLabel classifies trends", () => {
  assert.equal(signalLabel({ rsi14: 75, change7d: 1, change30d: 1 }), "OVERBOUGHT");
  assert.equal(signalLabel({ rsi14: 25, change7d: -1, change30d: -1 }), "OVERSOLD");
  assert.equal(signalLabel({ rsi14: 50, change7d: 6, change30d: 20 }), "UPTREND");
  assert.equal(signalLabel({ rsi14: 50, change7d: -6, change30d: -20 }), "DOWNTREND");
  assert.equal(signalLabel({ rsi14: 55, change7d: 1, change30d: 2 }), "NEUTRAL");
});

test("coinFromMarket + enrich map CoinGecko rows", () => {
  const row = {
    id: "bitcoin",
    symbol: "btc",
    name: "Bitcoin",
    current_price: 50000,
    price_change_percentage_24h: 1.2,
    price_change_percentage_7d_in_currency: 8,
    price_change_percentage_30d_in_currency: 25,
    market_cap: 990000000000,
    sparkline_7d: { price: Array.from({ length: 168 }, (_, i) => 48000 + i * 15) },
  };
  const coin = enrich(coinFromMarket(row));
  assert.equal(coin.symbol, "BTC");
  assert.equal(coin.price, 50000);
  assert.equal(coin.rsi14, 100);
  assert.equal(coin.signal, "OVERBOUGHT");
});
