'use client';

import React, { useEffect, useRef } from 'react';
import {
  ColorType,
  CrosshairMode,
  IChartApi,
  ISeriesApi,
  LineStyle,
  Time,
  createChart
} from 'lightweight-charts';
import { Candle, calculateEMA } from '@/lib/math-utils';
import { getInstrument, getTimeframeMeta } from '@/lib/instruments';
import { TimeframeProjection } from '@/lib/projection-engine';
import { ExecutionSignal } from '@/lib/execution-robot';

interface Props {
  symbol: string;
  timeframe: string;
  candles: Candle[];
  candleTheme: 'emerald-crimson' | 'monochrome-tv' | 'cyan-amber';
  showEma: boolean;
  projectionMode: boolean;
  projection: TimeframeProjection | null;
  robotMode: boolean;
  signal: ExecutionSignal | null;
}

export default function QuantumChartCanvas({
  symbol,
  timeframe,
  candles,
  candleTheme,
  showEma,
  projectionMode,
  projection,
  robotMode,
  signal
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const projSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const priceLinesRef = useRef<ReturnType<ISeriesApi<'Candlestick'>['createPriceLine']>[]>([]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#0B0E11' },
        textColor: '#848E9C',
        fontFamily: 'var(--font-jetbrains), monospace',
        fontSize: 11
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.04)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.04)' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#475569', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#475569', width: 1, style: LineStyle.Dashed }
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
        autoScale: true
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 16
      },
      handleScroll: { vertTouchDrag: true, horzTouchDrag: true },
      handleScale: { pinch: true, axisPressedMouseMove: true }
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#0ECB81',
      downColor: '#F6465D',
      borderVisible: false,
      wickUpColor: '#0ECB81',
      wickDownColor: '#F6465D'
    });

    const ema20Series = chart.addLineSeries({
      color: '#38BDF8',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false
    });

    const ema50Series = chart.addLineSeries({
      color: '#F59E0B',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false
    });

    const projSeries = chart.addLineSeries({
      color: '#0ECB81',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: true,
      lastValueVisible: true,
      title: 'TARGET'
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    projSeriesRef.current = projSeries;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({
          width: Math.floor(entry.contentRect.width),
          height: Math.floor(entry.contentRect.height)
        });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const inst = getInstrument(symbol);
    const up = candleTheme === 'monochrome-tv' ? '#FFFFFF' : candleTheme === 'cyan-amber' ? '#38BDF8' : '#0ECB81';
    const down = candleTheme === 'monochrome-tv' ? '#1E2329' : candleTheme === 'cyan-amber' ? '#F59E0B' : '#F6465D';
    const wickDown = candleTheme === 'monochrome-tv' ? '#848E9C' : down;

    candleSeriesRef.current?.applyOptions({
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: wickDown,
      borderVisible: candleTheme === 'monochrome-tv',
      borderColor: '#848E9C',
      priceFormat: {
        type: 'price',
        precision: inst.decimals,
        minMove: Math.pow(10, -inst.decimals)
      }
    });
  }, [symbol, candleTheme]);

  useEffect(() => {
    const cs = candleSeriesRef.current;
    const e20 = ema20SeriesRef.current;
    const e50 = ema50SeriesRef.current;
    const ps = projSeriesRef.current;
    if (!cs || !e20 || !e50 || !ps || candles.length === 0) return;

    cs.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      }))
    );

    if (showEma) {
      const closes = candles.map((c) => c.close);
      const arr20 = calculateEMA(closes, 20);
      const arr50 = calculateEMA(closes, 50);
      e20.setData(candles.map((c, i) => ({ time: c.time as Time, value: arr20[i] })));
      e50.setData(candles.map((c, i) => ({ time: c.time as Time, value: arr50[i] })));
    } else {
      e20.setData([]);
      e50.setData([]);
    }

    if (projectionMode && projection && projection.trajectory.length > 0) {
      const tf = getTimeframeMeta(timeframe);
      const lastBar = candles[candles.length - 1];
      const isBull = projection.direction === 'BULLISH';
      ps.applyOptions({
        color: isBull ? '#0ECB81' : '#F6465D',
        title: `${projection.direction} (${projection.horizonLabel})`
      });
      ps.setData([
        { time: lastBar.time as Time, value: lastBar.close },
        ...projection.trajectory.map((pt) => ({
          time: (lastBar.time + pt.step * tf.granularity) as Time,
          value: pt.price
        }))
      ]);
    } else {
      ps.setData([]);
    }

    for (const line of priceLinesRef.current) {
      cs.removePriceLine(line);
    }
    priceLinesRef.current = [];

    if (robotMode && signal) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: signal.entryPrice,
          color: '#38BDF8',
          lineWidth: 1,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `ENTRY ${signal.action}`
        }),
        cs.createPriceLine({
          price: signal.stopLoss,
          color: '#F6465D',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `SL -${signal.slPips}p`
        }),
        cs.createPriceLine({
          price: signal.takeProfit,
          color: '#0ECB81',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `TP +${signal.tpPips}p (1:${signal.rrRatio})`
        })
      );
    }
  }, [candles, showEma, projectionMode, projection, robotMode, signal, timeframe]);

  return (
    <div className="relative w-full h-full bg-[#0B0E11]">
      <div ref={containerRef} className="w-full h-full" />
      {candles.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B0E11]/90 text-xs font-mono text-slate-400">
          Menarik data OHLC langsung dari server Deriv ({symbol})...
        </div>
      )}
    </div>
  );
}
