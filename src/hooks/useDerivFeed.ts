'use client';

import { useEffect, useRef, useState } from 'react';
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

interface RequestMeta {
  type: 'chart' | 'watchlist';
  symbol: string;
  tfId: string;
}

export function useDerivFeed(activeSymbol: string, activeTimeframe: string) {
  const [feedStatus, setFeedStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [tickers, setTickers] = useState<Record<string, TickerInfo>>({});
  const [candlesMap, setCandlesMap] = useState<Record<string, Candle[]>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const reqIdRef = useRef<number>(100);
  const reqMapRef = useRef<Record<number, RequestMeta>>({});
  const openMapRef = useRef<Record<string, boolean>>({});
  const activeRef = useRef({ symbol: activeSymbol, tfId: activeTimeframe });

  useEffect(() => {
    activeRef.current = { symbol: activeSymbol, tfId: activeTimeframe };
  }, [activeSymbol, activeTimeframe]);

  const requestChartCandles = (ws: WebSocket, symbol: string, tfId: string) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const inst = getInstrument(symbol);
    const tf = getTimeframeMeta(tfId);
    const reqId = reqIdRef.current++;
    reqMapRef.current[reqId] = { type: 'chart', symbol, tfId };

    ws.send(
      JSON.stringify({
        ticks_history: inst.derivSymbol,
        adjust_start_time: 1,
        count: 250,
        end: 'latest',
        start: 1,
        style: 'candles',
        granularity: tf.granularity,
        subscribe: 1,
        req_id: reqId
      })
    );
  };

  useEffect(() => {
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const connect = () => {
      if (!isMounted) return;
      setFeedStatus('connecting');
      const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isMounted) return;
        setFeedStatus('connected');

        ws.send(JSON.stringify({ active_symbols: 'brief', product_type: 'basic', req_id: 1 }));

        for (const inst of DERIV_INSTRUMENTS) {
          ws.send(JSON.stringify({ ticks: inst.derivSymbol, subscribe: 1 }));

          const reqId = reqIdRef.current++;
          reqMapRef.current[reqId] = { type: 'watchlist', symbol: inst.symbol, tfId: '1D' };
          ws.send(
            JSON.stringify({
              ticks_history: inst.derivSymbol,
              adjust_start_time: 1,
              count: 2,
              end: 'latest',
              start: 1,
              style: 'candles',
              granularity: 86400,
              req_id: reqId
            })
          );
        }

        requestChartCandles(ws, activeRef.current.symbol, activeRef.current.tfId);

        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ ping: 1 }));
        }, 20000);
      };

      ws.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const data = JSON.parse(event.data);

          if (data.msg_type === 'active_symbols' && Array.isArray(data.active_symbols)) {
            const statusObj: Record<string, boolean> = {};
            for (const item of data.active_symbols) {
              const matched = DERIV_INSTRUMENTS.find((i) => i.derivSymbol === item.symbol);
              if (matched) statusObj[matched.symbol] = Boolean(item.exchange_is_open);
            }
            openMapRef.current = statusObj;
          }

          if (data.msg_type === 'tick' && data.tick) {
            const inst = DERIV_INSTRUMENTS.find((i) => i.derivSymbol === data.tick.symbol);
            if (!inst) return;
            const quote = Number(data.tick.quote);
            const rounded = Number(quote.toFixed(inst.decimals));

            setTickers((prev) => {
              const old = prev[inst.symbol];
              const open = old?.open || rounded;
              const change = Number((rounded - open).toFixed(inst.decimals));
              const changePct = open ? Number(((change / open) * 100).toFixed(2)) : 0;
              return {
                ...prev,
                [inst.symbol]: {
                  price: rounded,
                  open,
                  change,
                  changePct,
                  bid: Number(Number(data.tick.bid || quote).toFixed(inst.decimals)),
                  ask: Number(Number(data.tick.ask || quote).toFixed(inst.decimals)),
                  high24: old ? Math.max(old.high24, rounded) : rounded,
                  low24: old ? Math.min(old.low24, rounded) : rounded,
                  isLiveDeriv: true,
                  exchangeOpen: true
                }
              };
            });

            if (inst.symbol === activeRef.current.symbol) {
              const key = `${inst.symbol}_${activeRef.current.tfId}`;
              setCandlesMap((prev) => {
                const series = prev[key];
                if (!series || series.length === 0) return prev;
                const copy = [...series];
                const last = { ...copy[copy.length - 1] };
                last.close = rounded;
                last.high = Math.max(last.high, rounded);
                last.low = Math.min(last.low, rounded);
                copy[copy.length - 1] = last;
                return { ...prev, [key]: copy };
              });
            }
          }

          if (data.msg_type === 'candles' && Array.isArray(data.candles)) {
            const meta = reqMapRef.current[Number(data.req_id)];
            if (!meta || data.candles.length === 0) return;
            const inst = getInstrument(meta.symbol);

            const seen = new Set<number>();
            const mapped: Candle[] = [];
            for (const c of data.candles) {
              const epochSec = Number(c.epoch);
              if (seen.has(epochSec)) continue;
              seen.add(epochSec);
              mapped.push({
                time: epochSec,
                open: Number(c.open),
                high: Number(c.high),
                low: Number(c.low),
                close: Number(c.close),
                volume: Math.round((Math.abs(Number(c.high) - Number(c.low)) / Math.max(inst.pipSize, 1e-5)) * 30 + 100)
              });
            }
            mapped.sort((a, b) => a.time - b.time);

            const latestBar = mapped[mapped.length - 1];
            const prevBar = mapped.length > 1 ? mapped[mapped.length - 2] : latestBar;

            if (meta.type === 'watchlist') {
              const closePrice = Number(latestBar.close.toFixed(inst.decimals));
              const refOpen = Number(prevBar.close.toFixed(inst.decimals));
              const change = Number((closePrice - refOpen).toFixed(inst.decimals));
              const changePct = refOpen ? Number(((change / refOpen) * 100).toFixed(2)) : 0;

              setTickers((prev) => ({
                ...prev,
                [inst.symbol]: {
                  price: closePrice,
                  open: refOpen,
                  change,
                  changePct,
                  bid: Number((closePrice - inst.pipSize * 0.5).toFixed(inst.decimals)),
                  ask: Number((closePrice + inst.pipSize * 0.5).toFixed(inst.decimals)),
                  high24: Number(latestBar.high.toFixed(inst.decimals)),
                  low24: Number(latestBar.low.toFixed(inst.decimals)),
                  isLiveDeriv: true,
                  exchangeOpen: openMapRef.current[inst.symbol] ?? inst.category === 'CRYPTO'
                }
              }));
            } else if (meta.type === 'chart') {
              setCandlesMap((prev) => ({
                ...prev,
                [`${meta.symbol}_${meta.tfId}`]: mapped
              }));
            }
          }

          if (data.msg_type === 'ohlc' && data.ohlc) {
            const inst = DERIV_INSTRUMENTS.find((i) => i.derivSymbol === data.ohlc.symbol);
            if (!inst || inst.symbol !== activeRef.current.symbol) return;
            const key = `${inst.symbol}_${activeRef.current.tfId}`;
            const barTime = Number(data.ohlc.open_time);
            const newBar: Candle = {
              time: barTime,
              open: Number(data.ohlc.open),
              high: Number(data.ohlc.high),
              low: Number(data.ohlc.low),
              close: Number(data.ohlc.close),
              volume: 200
            };

            setCandlesMap((prev) => {
              const series = prev[key];
              if (!series || series.length === 0) return { ...prev, [key]: [newBar] };
              const copy = [...series];
              if (copy[copy.length - 1].time === barTime) {
                copy[copy.length - 1] = newBar;
              } else if (barTime > copy[copy.length - 1].time) {
                copy.push(newBar);
              }
              return { ...prev, [key]: copy };
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (pingTimer) clearInterval(pingTimer);
        if (isMounted) {
          setFeedStatus('reconnecting');
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      isMounted = false;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      requestChartCandles(ws, activeSymbol, activeTimeframe);
    }
  }, [activeSymbol, activeTimeframe]);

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

  return { feedStatus, tickers, candlesMap, orderbook };
}
