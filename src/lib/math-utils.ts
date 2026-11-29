export interface Candle {
  time: number; // Epoch seconds (TradingView Lightweight Charts standard)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function calculateEMA(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema = new Array<number>(values.length);
  ema[0] = values[0];
  for (let i = 1; i < values.length; i++) {
    ema[i] = values[i] * k + ema[i - 1] * (1 - k);
  }
  return ema;
}

export function calculateATR(candles: Candle[], period = 14): number {
  if (candles.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    trs.push(
      Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prevClose),
        Math.abs(curr.low - prevClose)
      )
    );
  }
  const slice = trs.slice(-period);
  return slice.length > 0 ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
}

export function calculateRSI(closes: number[], period = 14): number[] {
  if (closes.length <= period) return new Array<number>(closes.length).fill(50);
  const rsi = new Array<number>(closes.length).fill(50);
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;
  rsi[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return rsi;
}

export function linearRegression(values: number[]) {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: values[0] || 0, stdDev: 0 };

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const residual = values[i] - (intercept + slope * i);
    ssRes += residual * residual;
  }

  return { slope, intercept, stdDev: Math.sqrt(ssRes / n) };
}

export function computeHurstExponent(closes: number[]): number {
  const n = closes.length;
  if (n < 20) return 0.54;
  const returns: number[] = [];
  for (let i = 1; i < n; i++) {
    returns.push(Math.log(Math.max(1e-9, closes[i] / Math.max(1e-9, closes[i - 1]))));
  }
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  let cumDev = 0;
  let maxDev = -Infinity;
  let minDev = Infinity;
  let sumSq = 0;

  for (const r of returns) {
    const d = r - mean;
    cumDev += d;
    if (cumDev > maxDev) maxDev = cumDev;
    if (cumDev < minDev) minDev = cumDev;
    sumSq += d * d;
  }

  const range = maxDev - minDev;
  const std = Math.sqrt(sumSq / returns.length);
  if (std === 0 || range === 0) return 0.5;
  return Math.max(0.28, Math.min(0.84, Math.log(range / std) / Math.log(returns.length)));
}

export function detectLiquidityTargets(candles: Candle[]) {
  if (candles.length < 15) {
    const last = candles[candles.length - 1]?.close || 100;
    return { buySideLiquidity: last * 1.005, sellSideLiquidity: last * 0.995, fvgType: 'BALANCED' as const };
  }

  const recent = candles.slice(-60);
  let swingHigh = -Infinity;
  let swingLow = Infinity;

  for (let i = 2; i < recent.length - 2; i++) {
    const c = recent[i];
    if (c.high >= recent[i - 1].high && c.high >= recent[i - 2].high && c.high >= recent[i + 1].high && c.high >= recent[i + 2].high) {
      if (c.high > swingHigh) swingHigh = c.high;
    }
    if (c.low <= recent[i - 1].low && c.low <= recent[i - 2].low && c.low <= recent[i + 1].low && c.low <= recent[i + 2].low) {
      if (c.low < swingLow) swingLow = c.low;
    }
  }

  const lastClose = recent[recent.length - 1].close;
  if (!Number.isFinite(swingHigh) || swingHigh <= lastClose) swingHigh = Math.max(...recent.map((c) => c.high));
  if (!Number.isFinite(swingLow) || swingLow >= lastClose) swingLow = Math.min(...recent.map((c) => c.low));

  let fvgType: 'BULLISH_FVG' | 'BEARISH_FVG' | 'BALANCED' = 'BALANCED';
  for (let i = recent.length - 2; i >= 2; i--) {
    if (recent[i].low > recent[i - 2].high) {
      fvgType = 'BULLISH_FVG';
      break;
    }
    if (recent[i].high < recent[i - 2].low) {
      fvgType = 'BEARISH_FVG';
      break;
    }
  }

  return { buySideLiquidity: swingHigh, sellSideLiquidity: swingLow, fvgType };
}
