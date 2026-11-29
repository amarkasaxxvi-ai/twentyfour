import { getInstrument } from './instruments';
import { Candle, calculateATR, detectLiquidityTargets } from './math-utils';
import { TimeframeProjection } from './projection-engine';

export interface ExecutionSignal {
  id: string;
  timestamp: string;
  symbol: string;
  timeframe: string;
  action: 'BUY' | 'SELL';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  slPips: number;
  tpPips: number;
  maxAllowedSlPips: number;
  rrRatio: number;
  rationale: string;
  outcome: 'RUNNING' | 'TP HIT' | 'SL HIT';
}

export function evaluateExecutionSignal(
  symbol: string,
  tfId: string,
  candles: Candle[],
  projection: TimeframeProjection | null
): ExecutionSignal | null {
  if (candles.length < 30 || !projection) return null;
  const inst = getInstrument(symbol);
  const entryPrice = candles[candles.length - 1].close;
  const atr = calculateATR(candles, 14) || inst.typicalAtr * 0.4;
  const liq = detectLiquidityTargets(candles);
  const isBuy = projection.direction === 'BULLISH';

  // STRICT RISK GUARD: Maksimal 30 pips pada XAUUSD
  const rawSlPips = Math.round((atr * 0.42) / inst.pipSize);
  const minSlPips = Math.max(8, Math.round(inst.maxSlPips * 0.45));
  const slPips = Math.min(inst.maxSlPips, Math.max(minSlPips, rawSlPips));
  const slDistance = Number((slPips * inst.pipSize).toFixed(inst.decimals));

  // STRICT REWARD RATIO: Wajib RR >= 1 : 3.0
  const magnetDist = isBuy
    ? Math.abs(liq.buySideLiquidity - entryPrice)
    : Math.abs(entryPrice - liq.sellSideLiquidity);
  const rawRr = magnetDist / Math.max(slDistance, inst.pipSize);
  const rrRatio = Number(Math.min(4.4, Math.max(3.15, rawRr)).toFixed(2));

  const tpPips = Math.round(slPips * rrRatio);
  const tpDistance = Number((tpPips * inst.pipSize).toFixed(inst.decimals));

  const stopLoss = Number((isBuy ? entryPrice - slDistance : entryPrice + slDistance).toFixed(inst.decimals));
  const takeProfit = Number((isBuy ? entryPrice + tpDistance : entryPrice - tpDistance).toFixed(inst.decimals));

  return {
    id: `SIG-${symbol}-${tfId}-${Math.round(entryPrice * 100)}`,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    symbol,
    timeframe: tfId,
    action: isBuy ? 'BUY' : 'SELL',
    entryPrice,
    stopLoss,
    takeProfit,
    slPips,
    tpPips,
    maxAllowedSlPips: inst.maxSlPips,
    rrRatio,
    outcome: 'RUNNING',
    rationale: isBuy
      ? `Konfluensi Bullish + Sweep Sell-Side Liquidity (${liq.sellSideLiquidity}). SL ketat ${slPips}p (≤${inst.maxSlPips}p) dengan TP RR 1:${rrRatio}.`
      : `Konfluensi Bearish + Sweep Buy-Side Liquidity (${liq.buySideLiquidity}). SL ketat ${slPips}p (≤${inst.maxSlPips}p) dengan TP RR 1:${rrRatio}.`
  };
}
