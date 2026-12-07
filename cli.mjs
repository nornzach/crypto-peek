#!/usr/bin/env node
import { coinFromMarket, enrich, renderTable } from "./lib.mjs";

const API = "https://api.coingecko.com/api/v3";
const USAGE = `crypto-peek — quick crypto signal peek (CoinGecko)

Usage:
  crypto-peek                       Top 20 coins by market cap
  crypto-peek bitcoin ethereum      Specific coins (names or ids)
  crypto-peek --ids bitcoin,solana  Explicit CoinGecko ids

Options:
  --limit <n>    Number of coins (default 20, max 50)
  --json         Output raw JSON
  --help         Show this help
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API + path, { headers: { accept: "application/json" } });
    if (res.status === 429 && attempt < retries) {
      const waitMs = Number(res.headers.get("retry-after")) * 1000 || 2000 * (attempt + 1);
      await sleep(waitMs);
      continue;
    }
    if (res.status === 429) throw new Error("rate limited by CoinGecko, retry later");
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status} for ${path}`);
    return res.json();
  }
}

// Resolve user-supplied names ("bitcoin", "Solana") to CoinGecko ids.
async function resolveIds(queries) {
  const list = await getJson("/coins/list?include_platform=false");
  const byName = new Map();
  for (const c of list) {
    byName.set(c.id, c.id);
    byName.set(c.symbol?.toLowerCase(), c.symbol?.toLowerCase());
    byName.set(c.name.toLowerCase(), c.id);
  }
  return queries.map((q) => byName.get(q.toLowerCase()) ?? q);
}

// Free-tier markets often drops sparkline_7d; fetch hourly closes as a fallback.
async function fetchSparkline(id) {
  try {
    const chart = await getJson(
      `/coins/${id}/market_chart?vs_currency=usd&days=7&interval=hourly`
    );
    return Array.isArray(chart?.prices) ? chart.prices.map((p) => p[1]) : null;
  } catch {
    return null;
  }
}

async function main(argv) {
  const args = [...argv];
  let limit = 20;
  let jsonOut = false;
  let noSparkline = false;
  let ids = [];
  const queries = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--help" || a === "-h") return process.stdout.write(USAGE);
    if (a === "--json") jsonOut = true;
    else if (a === "--no-sparkline") noSparkline = true;
    else if (a === "--limit") limit = Math.min(50, Number(args[++i]) || 20);
    else if (a === "--ids") ids = args[++i].split(",").filter(Boolean);
    else queries.push(a);
  }

  let markets;
  if (ids.length || queries.length) {
    const resolved = ids.length ? ids : await resolveIds(queries);
    const data = await getJson(
      `/coins/markets?vs_currency=usd&ids=${resolved.join(",")}` +
        "&sparkline=true&price_change_percentage=24h,7d,30d"
    );
    markets = data.map(coinFromMarket);
  } else {
    const data = await getJson(
      `/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${limit}` +
        "&sparkline=true&price_change_percentage=24h,7d,30d"
    );
    markets = data.map(coinFromMarket);
  }

  if (!noSparkline && markets.some((c) => !c.sparkline7d)) {
    for (const coin of markets) {
      const closes = await fetchSparkline(coin.id);
      if (closes) coin.sparkline7d = closes;
    }
  }

  const coins = markets.map(enrich);
  if (jsonOut) return process.stdout.write(JSON.stringify(coins, null, 2) + "\n");
  process.stdout.write(renderTable(coins) + "\n");
}

main(process.argv.slice(2)).catch((err) => {
  process.stderr.write("crypto-peek: " + err.message + "\n");
  process.exitCode = 1;
});
