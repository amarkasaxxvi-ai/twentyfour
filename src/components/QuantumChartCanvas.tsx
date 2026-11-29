'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ColorType,
  CrosshairMode,
  IChartApi,
  ISeriesApi,
  LineStyle,
  MouseEventParams,
  Time,
  createChart
} from 'lightweight-charts';
import { Candle, calculateEMA } from '@/lib/math-utils';
import { formatPrice, getInstrument, getTimeframeMeta } from '@/lib/instruments';
import { TimeframeProjection } from '@/lib/projection-engine';
import { ExecutionSignal } from '@/lib/execution-robot';
import { Maximize2 } from 'lucide-react';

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
  feedStatus: 'connecting' | 'connected' | 'reconnecting';
  lastError?: string | null;
}

interface CrosshairReadout {
  open: number;
  high: number;
  low: number;
  close: number;
  ema20?: number;
  ema50?: number;
  isBull: boolean;
}

type CandlePriceLine = ReturnType<ISeriesApi<'Candlestick'>['createPriceLine']>;

export default function QuantumChartCanvas({
  symbol,
  timeframe,
  candles,
  candleTheme,
  showEma,
  projectionMode,
  projection,
  robotMode,
  signal,
  feedStatus,
  lastError
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const projMainRef = useRef<ISeriesApi<'Line'> | null>(null);
  const projUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const projLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const priceLinesRef = useRef<CandlePriceLine[]>([]);

  const [hoverReadout, setHoverReadout] = useState<CrosshairReadout | null>(null);

  // 1. Inisialisasi TradingView Lightweight Charts Engine 1:1
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#080A0F' },
        textColor: '#848E9C',
        fontFamily: 'var(--font-jetbrains), monospace',
        fontSize: 11
      },
      watermark: {
        visible: true,
        fontSize: 34,
        horzAlign: 'center',
        vertAlign: 'center',
        color: 'rgba(255, 255, 255, 0.045)',
        text: `${symbol} • ${timeframe}`
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.035)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.035)' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(148, 163, 184, 0.45)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1E2329'
        },
        horzLine: {
          color: 'rgba(148, 163, 184, 0.45)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1E2329'
        }
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
        autoScale: true,
        scaleMargins: {
          top: 0.14,
          bottom: 0.22
        }
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 18,
        barSpacing: 7,
        minBarSpacing: 2
      },
      handleScroll: {
        vertTouchDrag: true,
        horzTouchDrag: true,
        mouseWheel: true,
        pressedMouseMove: true
      },
      handleScale: {
        pinch: true,
        axisPressedMouseMove: true,
        mouseWheel: true
      }
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume'
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0
      }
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
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });

    const ema50Series = chart.addLineSeries({
      color: '#F59E0B',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });

    const projMain = chart.addLineSeries({
      color: '#0ECB81',
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      priceLineVisible: true,
      lastValueVisible: true,
      title: 'TARGET'
    });

    const projUpper = chart.addLineSeries({
      color: 'rgba(56, 189, 248, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });

    const projLower = chart.addLineSeries({
      color: 'rgba(56, 189, 248, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    projMainRef.current = projMain;
    projUpperRef.current = projUpper;
    projLowerRef.current = projLower;

    // Crosshair Move Handler: Baca nilai OHLC & EMA presisi saat disentuh jari
    const handleCrosshair = (param: MouseEventParams<Time>) => {
      if (!param.time || !param.seriesData) {
        setHoverReadout(null);
        return;
      }
      const bar = param.seriesData.get(candleSeries) as
        | { open: number; high: number; low: number; close: number }
        | undefined;
      if (!bar) {
        setHoverReadout(null);
        return;
      }
      const e20Val = param.seriesData.get(ema20Series) as { value?: number } | undefined;
      const e50Val = param.seriesData.get(ema50Series) as { value?: number } | undefined;

      setHoverReadout({
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        ema20: e20Val?.value,
        ema50: e50Val?.value,
        isBull: bar.close >= bar.open
      });
    };

    chart.subscribeCrosshairMove(handleCrosshair);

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
      chart.unsubscribeCrosshairMove(handleCrosshair);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // 2. Perbarui Watermark & Tema Warna Candlestick
  useEffect(() => {
    const inst = getInstrument(symbol);
    chartRef.current?.applyOptions({
      watermark: {
        visible: true,
        fontSize: 34,
        horzAlign: 'center',
        vertAlign: 'center',
        color: 'rgba(255, 255, 255, 0.045)',
        text: `${symbol} • ${timeframe}`
      }
    });

    const up =
      candleTheme === 'monochrome-tv'
        ? '#F8FAFC'
        : candleTheme === 'cyan-amber'
        ? '#38BDF8'
        : '#0ECB81';
    const down =
      candleTheme === 'monochrome-tv'
        ? '#1E293B'
        : candleTheme === 'cyan-amber'
        ? '#F59E0B'
        : '#F6465D';
    const wickDown = candleTheme === 'monochrome-tv' ? '#94A3B8' : down;

    candleSeriesRef.current?.applyOptions({
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: wickDown,
      borderVisible: candleTheme === 'monochrome-tv',
      borderColor: '#94A3B8',
      priceFormat: {
        type: 'price',
        precision: inst.decimals,
        minMove: Math.pow(10, -inst.decimals)
      }
    });
  }, [symbol, timeframe, candleTheme]);

  // 3. Sinkronisasi Data Candlestick, Volume, EMA, Proyeksi Masa Depan & Garis Robot 1:3 RR
  useEffect(() => {
    const cs = candleSeriesRef.current;
    const vs = volumeSeriesRef.current;
    const e20 = ema20SeriesRef.current;
    const e50 = ema50SeriesRef.current;
    const pm = projMainRef.current;
    const pu = projUpperRef.current;
    const pl = projLowerRef.current;

    if (!cs || !vs || !e20 || !e50 || !pm || !pu || !pl) return;

    if (candles.length === 0) {
      cs.setData([]);
      vs.setData([]);
      e20.setData([]);
      e50.setData([]);
      pm.setData([]);
      pu.setData([]);
      pl.setData([]);
      return;
    }

    cs.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      }))
    );

    vs.setData(
      candles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(14, 203, 129, 0.22)' : 'rgba(246, 70, 93, 0.22)'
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

    // Proyeksi Masa Depan + Upper/Lower Confidence Cone
    if (projectionMode && projection && projection.trajectory.length > 0) {
      const tf = getTimeframeMeta(timeframe);
      const lastBar = candles[candles.length - 1];
      const isBull = projection.direction === 'BULLISH';

      pm.applyOptions({
        color: isBull ? '#0ECB81' : '#F6465D',
        title: `${projection.direction === 'BULLISH' ? '▲' : '▼'} ${projection.horizonLabel}`
      });

      pm.setData([
        { time: lastBar.time as Time, value: lastBar.close },
        ...projection.trajectory.map((pt) => ({
          time: (lastBar.time + pt.step * tf.granularity) as Time,
          value: pt.price
        }))
      ]);

      pu.setData([
        { time: lastBar.time as Time, value: lastBar.close },
        ...projection.trajectory.map((pt) => ({
          time: (lastBar.time + pt.step * tf.granularity) as Time,
          value: pt.upper
        }))
      ]);

      pl.setData([
        { time: lastBar.time as Time, value: lastBar.close },
        ...projection.trajectory.map((pt) => ({
          time: (lastBar.time + pt.step * tf.granularity) as Time,
          value: pt.lower
        }))
      ]);
    } else {
      pm.setData([]);
      pu.setData([]);
      pl.setData([]);
    }

    // Bersihkan garis SL/TP lama & gambar garis Robot Eksekusi 1:3 RR baru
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

  const inst = getInstrument(symbol);
  const latestBar = candles[candles.length - 1];
  const displayBar: CrosshairReadout | null =
    hoverReadout ||
    (latestBar
      ? {
          open: latestBar.open,
          high: latestBar.high,
          low: latestBar.low,
          close: latestBar.close,
          isBull: latestBar.close >= latestBar.open
        }
      : null);

  return (
    <div className="relative w-full h-full bg-[#080A0F] select-none overflow-hidden">
      {/* Kanvas TradingView Lightweight Charts */}
      <div ref={containerRef} className="w-full h-full" />

      {/* TradingView-Style Floating OHLC & EMA Legend (Pojok Kiri Atas Kanvas) */}
      {displayBar && (
        <div className="pointer-events-none absolute top-2 left-2.5 z-10 flex flex-col gap-0.5 text-[10px] font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-400">
            <span className="font-bold text-slate-200">{inst.derivSymbol}</span>
            <span>
              O <strong className={displayBar.isBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{formatPrice(displayBar.open, inst.decimals)}</strong>
            </span>
            <span>
              H <strong className={displayBar.isBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{formatPrice(displayBar.high, inst.decimals)}</strong>
            </span>
            <span>
              L <strong className={displayBar.isBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{formatPrice(displayBar.low, inst.decimals)}</strong>
            </span>
            <span>
              C <strong className={displayBar.isBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{formatPrice(displayBar.close, inst.decimals)}</strong>
            </span>
          </div>

          {showEma && (
            <div className="flex items-center gap-2.5 text-[9.5px]">
              <span className="text-[#38BDF8]">
                EMA 20{displayBar.ema20 !== undefined ? `: ${formatPrice(displayBar.ema20, inst.decimals)}` : ''}
              </span>
              <span className="text-[#F59E0B]">
                EMA 50{displayBar.ema50 !== undefined ? `: ${formatPrice(displayBar.ema50, inst.decimals)}` : ''}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Tombol Liquid Glass Auto-Fit Zoom di Pojok Kiri Bawah Kanvas */}
      {candles.length > 0 && (
        <button
          type="button"
          onClick={() => chartRef.current?.timeScale().fitContent()}
          title="Reset Zoom Chart"
          className="ios-glass-pill ios-spring absolute bottom-7 left-2.5 z-10 w-7 h-7 rounded-lg flex items-center justify-center text-slate-300"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Overlay Status Koneksi Jika Data Belum Masuk */}
      {candles.length === 0 && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#080A0F]/90 px-6 text-center">
          <div className="w-6 h-6 rounded-full border-2 border-[#2962FF] border-t-transparent animate-spin" />
          <div className="text-xs font-mono font-semibold text-slate-200">
            {feedStatus === 'connected'
              ? `Mengunduh 250 candle ${inst.derivSymbol} (${timeframe}) dari Deriv...`
              : 'Menghubungkan ke server WebSocket Deriv...'}
          </div>
          {lastError && (
            <div className="text-[11px] font-mono text-[#F6465D] max-w-xs">{lastError}</div>
          )}
        </div>
      )}
    </div>
  );
}
