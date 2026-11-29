'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { TIMEFRAMES, formatPrice, getInstrument } from '@/lib/instruments';
import { computeAllTimeframesProjection } from '@/lib/projection-engine';
import { ExecutionSignal, evaluateExecutionSignal } from '@/lib/execution-robot';
import { useDerivFeed } from '@/hooks/useDerivFeed';
import QuantumChartCanvas from '@/components/QuantumChartCanvas';
import WatchlistPanel from '@/components/WatchlistPanel';
import ExploreWorldPanel from '@/components/ExploreWorldPanel';
import BottomSheets from '@/components/BottomSheets';
import { Activity, Bot, Compass, Layers, ListFilter, Settings, Sparkles } from 'lucide-react';

const FLAG_CYCLE = ['', '#F43F5E', '#F59E0B', '#10B981', '#38BDF8'];

export default function QuantumTerminalPage() {
  const [activeSymbol, setActiveSymbol] = useState('XAUUSD');
  const [activeTimeframe, setActiveTimeframe] = useState('1H');
  const [activeNav, setActiveNav] = useState<'chart' | 'watchlist' | 'explore'>('chart');

  const [projectionMode, setProjectionMode] = useState(false);
  const [robotOpen, setRobotOpen] = useState(false);
  const [orderflowOpen, setOrderflowOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<'interval' | 'symbol' | 'settings' | null>(null);

  const [candleTheme, setCandleTheme] = useState<'emerald-crimson' | 'monochrome-tv' | 'cyan-amber'>('emerald-crimson');
  const [showEma, setShowEma] = useState(true);

  const [flags, setFlags] = useState<Record<string, string>>({
    XAUUSD: '#F43F5E',
    BTCUSD: '#F59E0B',
    US30: '#38BDF8',
    UKOIL: '#10B981'
  });
  const [historySignals, setHistorySignals] = useState<ExecutionSignal[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('aether_quantum_signals_v3');
      if (saved) setHistorySignals(JSON.parse(saved));
    } catch {
      // Ignore storage error
    }
  }, []);

  const saveSignalToLedger = (sig: ExecutionSignal) => {
    setHistorySignals((prev) => {
      if (prev.some((s) => s.id === sig.id)) return prev;
      const updated = [sig, ...prev].slice(0, 40);
      try {
        localStorage.setItem('aether_quantum_signals_v3', JSON.stringify(updated));
      } catch {
        // Ignore storage error
      }
      return updated;
    });
  };

  const { feedStatus, tickers, candlesMap, orderbook } = useDerivFeed(activeSymbol, activeTimeframe);
  const inst = getInstrument(activeSymbol);
  const activeCandles = candlesMap[`${activeSymbol}_${activeTimeframe}`] || [];
  const activeTicker = tickers[activeSymbol];

  const allProjections = useMemo(
    () => computeAllTimeframesProjection(activeSymbol, candlesMap),
    [activeSymbol, candlesMap]
  );
  const activeProjection = allProjections[activeTimeframe] || Object.values(allProjections)[0] || null;

  const activeSignal = useMemo(
    () => evaluateExecutionSignal(activeSymbol, activeTimeframe, activeCandles, activeProjection),
    [activeSymbol, activeTimeframe, activeCandles, activeProjection]
  );

  const handleToggleFlag = (sym: string) => {
    setFlags((prev) => {
      const curr = prev[sym] || '';
      const next = FLAG_CYCLE[(FLAG_CYCLE.indexOf(curr) + 1) % FLAG_CYCLE.length];
      const copy = { ...prev };
      if (next) copy[sym] = next;
      else delete copy[sym];
      return copy;
    });
  };

  const lastBar = activeCandles[activeCandles.length - 1];

  return (
    <div className="flex flex-col w-screen h-[100dvh] bg-[#0B0E11] text-[#EAECEF] overflow-hidden">
      {/* Top TradingView Bar (Single-Line 44px, Zero Wrapping) */}
      <header className="h-11 px-3 bg-[#131722] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSheet('symbol')}
            className="px-2.5 py-1 rounded-lg bg-[#1E2329] font-mono text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap active:scale-95"
          >
            <span className={`w-2 h-2 rounded-full ${feedStatus === 'connected' ? 'bg-[#0ECB81]' : 'bg-amber-400'}`} />
            <span>{activeSymbol}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('interval')}
            className="px-2 py-1 rounded-lg bg-[#1E2329] font-mono text-xs font-bold text-[#38BDF8] whitespace-nowrap active:scale-95"
          >
            {activeTimeframe}
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setProjectionMode((v) => !v);
              setRobotOpen(false);
              setOrderflowOpen(false);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
              projectionMode ? 'bg-[#2962FF] text-white' : 'bg-[#1E2329] text-slate-300'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Proyeksi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRobotOpen((v) => !v);
              setProjectionMode(false);
              setOrderflowOpen(false);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
              robotOpen ? 'bg-[#0ECB81] text-slate-950' : 'bg-[#1E2329] text-slate-300'
            }`}
          >
            <Bot className="w-3 h-3" />
            <span>Robot 1:3</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOrderflowOpen((v) => !v);
              setProjectionMode(false);
              setRobotOpen(false);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
              orderflowOpen ? 'bg-amber-400 text-slate-950' : 'bg-[#1E2329] text-slate-300'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>DOM</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveSheet('settings')}
          className="w-8 h-8 rounded-lg bg-[#1E2329] flex items-center justify-center shrink-0 active:scale-95"
        >
          <Settings className="w-4 h-4 text-slate-300" />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_340px]">
        {activeNav === 'chart' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Compact OHLC Telemetry Strip */}
            <div className="px-3 py-1.5 bg-[#0B0E11] border-b border-white/5 flex items-center justify-between text-[11px] font-mono tabular-nums shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap">
                <span className="text-slate-400">{inst.derivSymbol}</span>
                {lastBar && (
                  <>
                    <span>O:{formatPrice(lastBar.open, inst.decimals)}</span>
                    <span>H:{formatPrice(lastBar.high, inst.decimals)}</span>
                    <span>L:{formatPrice(lastBar.low, inst.decimals)}</span>
                    <span className="font-bold text-white">C:{formatPrice(lastBar.close, inst.decimals)}</span>
                  </>
                )}
              </div>
              {activeTicker && (
                <span className={`ml-2 shrink-0 ${activeTicker.change >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                  {activeTicker.change >= 0 ? '+' : ''}
                  {activeTicker.changePct.toFixed(2)}%
                </span>
              )}
            </div>

            {/* 85%+ Unobstructed TradingView Lightweight Charts Canvas */}
            <div className="flex-1 min-h-0 relative">
              <QuantumChartCanvas
                symbol={activeSymbol}
                timeframe={activeTimeframe}
                candles={activeCandles}
                candleTheme={candleTheme}
                showEma={showEma}
                projectionMode={projectionMode}
                projection={activeProjection}
                robotMode={robotOpen}
                signal={activeSignal}
              />
            </div>

            {/* Docked Bottom Drawer: Deterministic Multi-Timeframe Projection */}
            {projectionMode && activeProjection && (
              <div className="bg-[#131722] border-t border-white/10 p-3 space-y-2 shrink-0 max-h-52 overflow-y-auto">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold ${activeProjection.direction === 'BULLISH' ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                    {activeProjection.verdictLabel} → {formatPrice(activeProjection.targetPrice, inst.decimals)} (
                    {activeProjection.direction === 'BULLISH' ? '+' : '-'}
                    {activeProjection.deltaPips}p • {activeProjection.horizonLabel})
                  </span>
                  <button type="button" onClick={() => setProjectionMode(false)} className="text-slate-400 px-1">
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {TIMEFRAMES.map((tf) => {
                    const p = allProjections[tf.id];
                    if (!p) return null;
                    return (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => setActiveTimeframe(tf.id)}
                        className={`p-1.5 rounded-lg border text-center ${
                          tf.id === activeTimeframe ? 'bg-[#1E2329] border-[#2962FF]' : 'border-white/10'
                        }`}
                      >
                        <div className="text-[10px] font-bold">{tf.label}</div>
                        <div className={`text-[9px] font-bold ${p.direction === 'BULLISH' ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                          {p.direction === 'BULLISH' ? 'BUY' : 'SELL'}
                        </div>
                        <div className="font-mono text-[9px] text-slate-300 mt-0.5 tabular-nums">
                          {formatPrice(p.targetPrice, inst.decimals)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Docked Bottom Drawer: Robot Eksekusi 1:3 RR */}
            {robotOpen && activeSignal && (
              <div className="bg-[#131722] border-t border-white/10 p-3 space-y-2 shrink-0 max-h-56 overflow-y-auto">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0ECB81]">
                    ROBOT {activeSignal.action} {activeSignal.symbol} • RR 1:{activeSignal.rrRatio} (SL {activeSignal.slPips}p / Max {activeSignal.maxAllowedSlPips}p)
                  </span>
                  <button
                    type="button"
                    onClick={() => saveSignalToLedger(activeSignal)}
                    className="px-2.5 py-1 rounded-lg bg-[#0ECB81] text-slate-950 font-bold text-[11px]"
                  >
                    + Simpan ({historySignals.length})
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs text-center tabular-nums">
                  <div className="p-1.5 rounded bg-[#1E2329]">ENTRY: {formatPrice(activeSignal.entryPrice, inst.decimals)}</div>
                  <div className="p-1.5 rounded bg-[#1E2329] text-[#F6465D]">SL: {formatPrice(activeSignal.stopLoss, inst.decimals)}</div>
                  <div className="p-1.5 rounded bg-[#1E2329] text-[#0ECB81]">TP: {formatPrice(activeSignal.takeProfit, inst.decimals)}</div>
                </div>
                {historySignals.length > 0 && (
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    Terakhir Disimpan: {historySignals[0].action} {historySignals[0].symbol} @ {historySignals[0].entryPrice} (RR 1:{historySignals[0].rrRatio})
                  </div>
                )}
              </div>
            )}

            {/* Docked Bottom Drawer: Orderbook DOM */}
            {orderflowOpen && (
              <div className="bg-[#131722] border-t border-white/10 p-3 font-mono text-[11px] tabular-nums shrink-0">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#0ECB81]">BID {orderbook.bidRatio}%</span>
                  <span className="text-slate-400">SPREAD {orderbook.spreadPips}p</span>
                  <span className="text-[#F6465D]">ASK {orderbook.askRatio}%</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    {orderbook.bids.slice(0, 3).map((b) => (
                      <div key={b.price} className="flex justify-between px-2 py-0.5 rounded bg-[#0ECB81]/15 text-[#0ECB81]">
                        <span>{formatPrice(b.price, inst.decimals)}</span>
                        <span>{b.volume}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-0.5">
                    {orderbook.asks.slice(-3).map((a) => (
                      <div key={a.price} className="flex justify-between px-2 py-0.5 rounded bg-[#F6465D]/15 text-[#F6465D]">
                        <span>{formatPrice(a.price, inst.decimals)}</span>
                        <span>{a.volume}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeNav === 'watchlist' && (
          <div className="flex-1 min-h-0">
            <WatchlistPanel
              activeSymbol={activeSymbol}
              tickers={tickers}
              flags={flags}
              onToggleFlag={handleToggleFlag}
              onSelectSymbol={(sym) => {
                setActiveSymbol(sym);
                setActiveNav('chart');
              }}
              onOpenSearch={() => setActiveSheet('symbol')}
            />
          </div>
        )}

        {activeNav === 'explore' && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y">
            <ExploreWorldPanel
              onJumpToPair={(sym) => {
                setActiveSymbol(sym);
                setActiveNav('chart');
              }}
            />
          </div>
        )}

        {/* Desktop Watchlist Sidebar */}
        <div className="hidden lg:block min-h-0">
          <WatchlistPanel
            activeSymbol={activeSymbol}
            tickers={tickers}
            flags={flags}
            onToggleFlag={handleToggleFlag}
            onSelectSymbol={(sym) => setActiveSymbol(sym)}
            onOpenSearch={() => setActiveSheet('symbol')}
          />
        </div>
      </main>

      {/* Docked Mobile Bottom Tab Bar (Zero Overlap) */}
      <nav className="lg:hidden bg-[#131722] border-t border-white/10 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] flex items-center justify-around shrink-0">
        <button
          type="button"
          onClick={() => setActiveNav('chart')}
          className={`flex-1 py-1 flex flex-col items-center gap-0.5 text-[11px] ${
            activeNav === 'chart' ? 'text-[#2962FF] font-bold' : 'text-slate-400'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Chart</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveNav('watchlist')}
          className={`flex-1 py-1 flex flex-col items-center gap-0.5 text-[11px] ${
            activeNav === 'watchlist' ? 'text-[#2962FF] font-bold' : 'text-slate-400'
          }`}
        >
          <ListFilter className="w-4 h-4" />
          <span>Daftar Pantau</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveNav('explore')}
          className={`flex-1 py-1 flex flex-col items-center gap-0.5 text-[11px] ${
            activeNav === 'explore' ? 'text-[#2962FF] font-bold' : 'text-slate-400'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Jelajahi</span>
        </button>
      </nav>

      <BottomSheets
        activeSheet={activeSheet}
        activeTimeframe={activeTimeframe}
        candleTheme={candleTheme}
        showEma={showEma}
        onClose={() => setActiveSheet(null)}
        onSelectTimeframe={(tf) => setActiveTimeframe(tf)}
        onSelectSymbol={(sym) => {
          setActiveSymbol(sym);
          setActiveNav('chart');
        }}
        onUpdateSettings={(cfg) => {
          setCandleTheme(cfg.candleTheme);
          setShowEma(cfg.showEma);
        }}
      />
    </div>
  );
}
