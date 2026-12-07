// Pure functions for crypto-peek. No network, no side effects: testable.

export function fmtUsd(value, { digits } = {}) {
  if (value == null || Number.isNaN(value)) return "n/a";
  const abs = Math.abs(value);
  let d = digits;
  if (d == null) {
    if (abs >= 1000) d = 0;
    else if (abs >= 1) d = 2;
    else if (abs >= 0.01) d = 4;
    else d = 6;
  }
  return "$" + value.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function fmtPct(value, { signed = true } = {}) {
  if (value == null || Number.isNaN(value)) return "n/a";
  const sign = signed && value > 0 ? "+" : "";
  return sign + value.toFixed(2) + "%";
}

// Percentage change from an older price to the current price.
export function changePct(current, older) {
  if (older == null || current == null || older === 0) return null;
  return ((current - older) / older) * 100;
}

// Classic Wilder RSI over closing prices (oldest first). Returns 0..100.
export function rsi(closes, period = 14) {
  if (!Array.isArray(closes) || closes.length < period + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) gains += delta;
    else losses -= delta;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const delta = closes[i] - closes[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

// Turn a signal score into a short human-readable label.
export function signalLabel({ rsi14, change7d, change30d }) {
  if (rsi14 != null && rsi14 >= 70) return "OVERBOUGHT";
  if (rsi14 != null && rsi14 <= 30) return "OVERSOLD";
  const strongUp = (change30d ?? 0) > 15 && (change7d ?? 0) > 5;
  const strongDown = (change30d ?? 0) < -15 && (change7d ?? 0) < -5;
  if (strongUp) return "UPTREND";
  if (strongDown) return "DOWNTREND";
  return "NEUTRAL";
}

// Flatten one CoinGecko market row into the shape the renderer prints.
export function coinFromMarket(m) {
  return {
    id: m.id,
    symbol: (m.symbol ?? "").toUpperCase(),
    name: m.name,
    price: m.current_price,
    change24h: m.price_change_percentage_24h ?? null,
    change7d: m.price_change_percentage_7d_in_currency ?? null,
    change30d: m.price_change_percentage_30d_in_currency ?? null,
    marketCap: m.market_cap ?? null,
    sparkline7d: m.sparkline_7d?.price ?? null,
  };
}

// Compute every derived metric for a coin (RSI from 7d hourly sparkline).
export function enrich(coin) {
  const closes = Array.isArray(coin.sparkline7d) && coin.sparkline7d.length ? coin.sparkline7d : null;
  const rsi14 = closes ? rsi(closes) : null;
  return {
    ...coin,
    rsi14,
    signal: signalLabel({ rsi14, change7d: coin.change7d, change30d: coin.change30d }),
  };
}

export function renderTable(coins) {
  const headers = ["COIN", "PRICE", "24H", "7D", "30D", "RSI(14)", "SIGNAL"];
  const rows = coins.map((c) => [
    `${c.symbol} ${c.name}`,
    fmtUsd(c.price),
    fmtPct(c.change24h),
    fmtPct(c.change7d),
    fmtPct(c.change30d),
    c.rsi14 == null ? "n/a" : c.rsi14.toFixed(1),
    c.signal,
  ]);
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i]).length))
  );
  const line = (cells) =>
    cells.map((cell, i) => String(cell).padEnd(widths[i])).join("  ");
  const sep = widths.map((w) => "-".repeat(w)).join("  ");
  return [line(headers), sep, ...rows.map(line)].join("\n");
}
