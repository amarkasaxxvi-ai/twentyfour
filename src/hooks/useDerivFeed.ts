'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DERIV_INSTRUMENTS, getInstrument, getTimeframeMeta } from '@/lib/instruments';
import { Candle, detectLiquidityTargets } from '@/lib/math-utils';

export interface TickerInfo {
  price: number;
  open: number;
  change: number;
  changePct: number;
  bid: number;
  ask: number;
  high24: number;
  low24: number;
  isLiveDeriv: boolean;
  exchangeOpen: boolean;
  lastUpdated: number;
}

export interface OrderbookData {
  symbol: string;
  midPrice: number;
  spreadPips: number;
  bidRatio: number;
  askRatio: number;
  asks: { price: number; volume: number; isWall: boolean }[];
  bids: { price: number; volume: number; isWall: boolean }[];
}

interface PendingRequest {
  kind: 'chart' | 'watchlist';
  symbol: string;
  tfId: string;
}

const DERIV_WS_ENDPOINTS = [
  'wss://ws.derivws.com/websockets/v3?app_id=1089',
  'wss://ws.binaryws.com/websockets/v3?app_id=1089'
];

export function useDerivFeed(activeSymbol: string, activeTimeframe: string) {
  const [feedStatus, setFeedStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [lastError, setLastError] = useState<string | null>(null);
  const [tickers, setTickers] = useState<Record<string, TickerInfo>>({});
  const [candlesMap, setCandlesMap] = useState<Record<string, Candle[]>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const endpointIndexRef = useRef<number>(0);
  const reqCounterRef = useRef<number>(1000);
  const reqRegistryRef = useRef<Record<number, PendingRequest>>({});
  const activeChartSubIdRef = useRef<string | null>(null);
  const queueTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const activeSelectionRef = useRef({ symbol: activeSymbol, tfId: activeTimeframe });

  useEffect(() => {
    activeSelectionRef.current = { symbol: activeSymbol, tfId: activeTimeframe };
  }, [activeSymbol, activeTimeframe]);

  const clearScheduledTimers = useCallback(() => {
    for (const timer of queueTimersRef.current) {
      clearTimeout(timer);
    }
    queueTimersRef.current = [];
  }, []);

  const transmit = useCallback((ws: WebSocket | null, payload: Record<string, unknown>) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  // Meminta 250 candle historis + live OHLC subscription tunggal untuk chart utama
  const subscribeActiveChart = useCallback(
    (ws: WebSocket | null, symbol: string, tfId: string) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      // Batalkan langganan chart sebelumnya agar tidak terjadi kebocoran stream
      if (activeChartSubIdRef.current) {
        transmit(ws, { forget: activeChartSubIdRef.current });
        activeChartSubIdRef.current = null;
      }

      const inst = getInstrument(symbol);
      const tf = getTimeframeMeta(tfId);
      const reqId = reqCounterRef.current++;
      reqRegistryRef.current[reqId] = { kind: 'chart', symbol, tfId };

      transmit(ws, {
        ticks_history: inst.derivSymbol,
        adjust_start_time: 1,
        count: 250,
        end: 'latest',
        start: 1,
        style: 'candles',
        granularity: tf.granularity,
        subscribe: 1,
        req_id: reqId
      });
    },
    [transmit]
  );

  useEffect(() => {
    let mounted = true;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const establishConnection = () => {
      if (!mounted) return;
      clearScheduledTimers();
      setFeedStatus('connecting');

      const endpoint = DERIV_WS_ENDPOINTS[endpointIndexRef.current % DERIV_WS_ENDPOINTS.length];
      const ws = new WebSocket(endpoint);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mounted) return;
        setFeedStatus('connected');
        setLastError(null);

        // 1. Segera tarik 250 candle + live OHLC stream untuk chart yang sedang dibuka
        subscribeActiveChart(ws, activeSelectionRef.current.symbol, activeSelectionRef.current.tfId);

        // 2. Tarik data 2 candle harian terbaru (untuk harga terakhir & % perubahan) secara bertahap per 80ms
        DERIV_INSTRUMENTS.forEach((inst, index) => {
          const timer = setTimeout(() => {
            if (!mounted || ws.readyState !== WebSocket.OPEN) return;

            const reqId = reqCounterRef.current++;
            reqRegistryRef.current[reqId] = {
              kind: 'watchlist',
              symbol: inst.symbol,
              tfId: '1D'
            };

            transmit(ws, {
              ticks_history: inst.derivSymbol,
              adjust_start_time: 1,
              count: 2,
              end: 'latest',
              start: 1,
              style: 'candles',
              granularity: 86400,
              req_id: reqId
            });

            // Khusus Crypto (24/7 aktif), aktifkan juga streaming tick per detik
            if (inst.category === 'CRYPTO') {
              transmit(ws, { ticks: inst.derivSymbol, subscribe: 1 });
            }
          }, 100 + index * 80);

          queueTimersRef.current.push(timer);
        });

        heartbeatTimer = setInterval(() => {
          transmit(ws, { ping: 1 });
        }, 20000);
      };

      ws.onmessage = (event) => {
        if (!mounted) return;
        try {
          const data = JSON.parse(event.data);

          if (data.error) {
            if (data.error.code !== 'MarketIsClosed') {
              setLastError(`${data.error.code}: ${data.error.message}`);
            }
            return;
          }

          // A. Balasan Histori Candle (Berhasil 24/7 baik saat pasar buka maupun libur akhir pekan)
          if (data.msg_type === 'candles' && Array.isArray(data.candles)) {
            const meta = reqRegistryRef.current[Number(data.req_id)];
            if (!meta || data.candles.length === 0) return;

            if (meta.kind === 'chart' && data.subscription?.id) {
              activeChartSubIdRef.current = String(data.subscription.id);
            }

            const inst = getInstrument(meta.symbol);
            const seenEpochs = new Set<number>();
            const normalizedCandles: Candle[] = [];

            for (const rawBar of data.candles) {
              const epoch = Number(rawBar.epoch);
              if (!Number.isFinite(epoch) || seenEpochs.has(epoch)) continue;
              seenEpochs.add(epoch);

              const open = Number(rawBar.open);
              const high = Number(rawBar.high);
              const low = Number(rawBar.low);
              const close = Number(rawBar.close);

              normalizedCandles.push({
                time: epoch,
                open,
                high,
                low,
                close,
                volume: Math.round((Math.abs(high - low) / Math.max(inst.pipSize, 1e-6)) * 30 + 110)
              });
            }

            normalizedCandles.sort((a, b) => a.time - b.time);
            if (normalizedCandles.length === 0) return;

            const latest = normalizedCandles[normalizedCandles.length - 1];
            const previous = normalizedCandles.length > 1 ? normalizedCandles[normalizedCandles.length - 2] : latest;

            if (meta.kind === 'watchlist') {
              const closePrice = Number(latest.close.toFixed(inst.decimals));
              const refPrice = Number(previous.close.toFixed(inst.decimals));
              const delta = Number((closePrice - refPrice).toFixed(inst.decimals));
              const deltaPct = refPrice !== 0 ? Number(((delta / refPrice) * 100).toFixed(2)) : 0;

              setTickers((prev) => ({
                ...prev,
                [inst.symbol]: {
                  price: closePrice,
                  open: refPrice,
                  change: delta,
                  changePct: deltaPct,
                  bid: Number((closePrice - inst.pipSize * 0.4).toFixed(inst.decimals)),
                  ask: Number((closePrice + inst.pipSize * 0.4).toFixed(inst.decimals)),
                  high24: Number(latest.high.toFixed(inst.decimals)),
                  low24: Number(latest.low.toFixed(inst.decimals)),
                  isLiveDeriv: true,
                  exchangeOpen: inst.category === 'CRYPTO',
                  lastUpdated: Date.now()
                }
              }));
            } else if (meta.kind === 'chart') {
              setCandlesMap((prev) => ({
                ...prev,
                [`${meta.symbol}_${meta.tfId}`]: normalizedCandles
              }));

              // Sinkronkan juga ticker utama dengan harga penutupan candle chart terbaru
              const closePrice = Number(latest.close.toFixed(inst.decimals));
              setTickers((prev) => {
                const existing = prev[inst.symbol];
                const refOpen = existing?.open || Number(latest.open.toFixed(inst.decimals));
                const delta = Number((closePrice - refOpen).toFixed(inst.decimals));
                const deltaPct = refOpen !== 0 ? Number(((delta / refOpen) * 100).toFixed(2)) : 0;
                return {
                  ...prev,
                  [inst.symbol]: {
                    price: closePrice,
                    open: refOpen,
                    change: delta,
                    changePct: deltaPct,
                    bid: Number((closePrice - inst.pipSize * 0.4).toFixed(inst.decimals)),
                    ask: Number((closePrice + inst.pipSize * 0.4).toFixed(inst.decimals)),
                    high24: existing ? Math.max(existing.high24, latest.high) : latest.high,
                    low24: existing ? Math.min(existing.low24, latest.low) : latest.low,
                    isLiveDeriv: true,
                    exchangeOpen: existing?.exchangeOpen ?? inst.category === 'CRYPTO',
                    lastUpdated: Date.now()
                  }
                };
              });
            }
          }

          // B. Streaming OHLC Real-Time untuk Chart Aktif
          if (data.msg_type === 'ohlc' && data.ohlc) {
            const inst = DERIV_INSTRUMENTS.find((i) => i.derivSymbol === data.ohlc.symbol);
            if (!inst) return;

            const closePrice = Number(Number(data.ohlc.close).toFixed(inst.decimals));
            const openPrice = Number(Number(data.ohlc.open).toFixed(inst.decimals));
            const highPrice = Number(Number(data.ohlc.high).toFixed(inst.decimals));
            const lowPrice = Number(Number(data.ohlc.low).toFixed(inst.decimals));
            const barEpoch = Number(data.ohlc.open_time);

            if (inst.symbol === activeSelectionRef.current.symbol) {
              const key = `${inst.symbol}_${activeSelectionRef.current.tfId}`;
              const liveBar: Candle = {
                time: barEpoch,
                open: openPrice,
                high: highPrice,
                low: lowPrice,
                close: closePrice,
                volume: 240
              };

              setCandlesMap((prev) => {
                const series = prev[key];
                if (!series || series.length === 0) return { ...prev, [key]: [liveBar] };
                const copy = [...series];
                const lastIdx = copy.length - 1;
                if (copy[lastIdx].time === barEpoch) {
                  copy[lastIdx] = liveBar;
                } else if (barEpoch > copy[lastIdx].time) {
                  copy.push(liveBar);
                }
                return { ...prev, [key]: copy };
              });
            }

            setTickers((prev) => {
              const old = prev[inst.symbol];
              const refOpen = old?.open || openPrice;
              const delta = Number((closePrice - refOpen).toFixed(inst.decimals));
              const deltaPct = refOpen !== 0 ? Number(((delta / refOpen) * 100).toFixed(2)) : 0;
              return {
                ...prev,
                [inst.symbol]: {
                  price: closePrice,
                  open: refOpen,
                  change: delta,
                  changePct: deltaPct,
                  bid: Number((closePrice - inst.pipSize * 0.4).toFixed(inst.decimals)),
                  ask: Number((closePrice + inst.pipSize * 0.4).toFixed(inst.decimals)),
                  high24: old ? Math.max(old.high24, highPrice) : highPrice,
                  low24: old ? Math.min(old.low24, lowPrice) : lowPrice,
                  isLiveDeriv: true,
                  exchangeOpen: true,
                  lastUpdated: Date.now()
                }
              };
            });
          }

          // C. Streaming Tick Real-Time (Crypto 24/7)
          if (data.msg_type === 'tick' && data.tick) {
            const inst = DERIV_INSTRUMENTS.find((i) => i.derivSymbol === data.tick.symbol);
            if (!inst) return;
            const quote = Number(Number(data.tick.quote).toFixed(inst.decimals));

            setTickers((prev) => {
              const old = prev[inst.symbol];
              const refOpen = old?.open || quote;
              const delta = Number((quote - refOpen).toFixed(inst.decimals));
              const deltaPct = refOpen !== 0 ? Number(((delta / refOpen) * 100).toFixed(2)) : 0;
              return {
                ...prev,
                [inst.symbol]: {
                  price: quote,
                  open: refOpen,
                  change: delta,
                  changePct: deltaPct,
                  bid: Number(Number(data.tick.bid || quote).toFixed(inst.decimals)),
                  ask: Number(Number(data.tick.ask || quote).toFixed(inst.decimals)),
                  high24: old ? Math.max(old.high24, quote) : quote,
                  low24: old ? Math.min(old.low24, quote) : quote,
                  isLiveDeriv: true,
                  exchangeOpen: true,
                  lastUpdated: Date.now()
                }
              };
            });
          }
        } catch {
          // Abaikan frame non-JSON
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      ws.onclose = () => {
        clearScheduledTimers();
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (mounted) {
          endpointIndexRef.current += 1;
          setFeedStatus('reconnecting');
          reconnectTimer = setTimeout(establishConnection, 1800);
        }
      };
    };

    establishConnection();

    return () => {
      mounted = false;
      clearScheduledTimers();
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [clearScheduledTimers, subscribeActiveChart, transmit]);

  useEffect(() => {
    subscribeActiveChart(wsRef.current, activeSymbol, activeTimeframe);
  }, [activeSymbol, activeTimeframe, subscribeActiveChart]);

  const activeCandles = candlesMap[`${activeSymbol}_${activeTimeframe}`] || [];
  const activeTicker = tickers[activeSymbol];
  const inst = getInstrument(activeSymbol);
  const midPrice = activeTicker?.price || activeCandles[activeCandles.length - 1]?.close || 0;
  const step = inst.pipSize * (activeSymbol === 'BTCUSD' ? 15 : activeSymbol === 'US30' ? 5 : 2);
  const liq = detectLiquidityTargets(activeCandles);

  const asks = Array.from({ length: 6 }, (_, idx) => {
    const lvl = 6 - idx;
    const price = Number((midPrice + lvl * step).toFixed(inst.decimals));
    const isWall = Math.abs(price - liq.buySideLiquidity) < step * 3;
    return { price, volume: Math.round((140 + lvl * 35) * (isWall ? 2.2 : 1)), isWall };
  });

  const bids = Array.from({ length: 6 }, (_, idx) => {
    const lvl = idx + 1;
    const price = Number((midPrice - lvl * step).toFixed(inst.decimals));
    const isWall = Math.abs(price - liq.sellSideLiquidity) < step * 3;
    return { price, volume: Math.round((145 + lvl * 38) * (isWall ? 2.2 : 1)), isWall };
  });

  const totBid = bids.reduce((a, b) => a + b.volume, 0);
  const totAsk = asks.reduce((a, b) => a + b.volume, 0);
  const bidRatio = Number(((totBid / Math.max(1, totBid + totAsk)) * 100).toFixed(1));

  const orderbook: OrderbookData = {
    symbol: activeSymbol,
    midPrice,
    spreadPips: Number((((activeTicker?.ask || midPrice) - (activeTicker?.bid || midPrice)) / inst.pipSize || 1.0).toFixed(1)),
    bidRatio,
    askRatio: Number((100 - bidRatio).toFixed(1)),
    asks,
    bids
  };

  return { feedStatus, lastError, tickers, candlesMap, orderbook };
}
