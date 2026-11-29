'use client';

import React, { useState } from 'react';
import { DERIV_INSTRUMENTS, TIMEFRAMES } from '@/lib/instruments';
import { X, Search } from 'lucide-react';

interface Props {
  activeSheet: 'interval' | 'symbol' | 'settings' | null;
  activeTimeframe: string;
  candleTheme: 'emerald-crimson' | 'monochrome-tv' | 'cyan-amber';
  showEma: boolean;
  onClose: () => void;
  onSelectTimeframe: (tf: string) => void;
  onSelectSymbol: (sym: string) => void;
  onUpdateSettings: (cfg: {
    candleTheme: 'emerald-crimson' | 'monochrome-tv' | 'cyan-amber';
    showEma: boolean;
  }) => void;
}

export default function BottomSheets({
  activeSheet,
  activeTimeframe,
  candleTheme,
  showEma,
  onClose,
  onSelectTimeframe,
  onSelectSymbol,
  onUpdateSettings
}: Props) {
  const [query, setQuery] = useState('');
  if (!activeSheet) return null;

  const filteredSymbols = DERIV_INSTRUMENTS.filter(
    (i) =>
      i.symbol.toLowerCase().includes(query.toLowerCase()) ||
      i.name.toLowerCase().includes(query.toLowerCase()) ||
      i.derivSymbol.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#131722] border-t border-white/15 rounded-t-3xl p-5 pb-8 space-y-4 max-h-[82dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />

        {activeSheet === 'interval' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Interval Timeframe</h2>
              <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-[#1E2329] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => {
                    onSelectTimeframe(tf.id);
                    onClose();
                  }}
                  className={`py-3 rounded-xl font-mono text-sm font-bold border ${
                    tf.id === activeTimeframe
                      ? 'bg-[#2962FF] text-white border-[#2962FF]'
                      : 'bg-[#1E2329] text-slate-200 border-white/10'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </>
        )}

        {activeSheet === 'symbol' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Pilih Simbol Deriv (cry / frx / OTC)</h2>
              <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-[#1E2329] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B0E11] border border-white/10">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari XAUUSD, BTCUSD, US30, UKOIL..."
                className="bg-transparent outline-none text-sm flex-1 text-white"
              />
            </div>
            <div className="space-y-1 max-h-80 overflow-y-auto">
              {filteredSymbols.map((inst) => (
                <button
                  key={inst.symbol}
                  type="button"
                  onClick={() => {
                    onSelectSymbol(inst.symbol);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[#1E2329] text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${inst.gradient} flex items-center justify-center text-[10px] font-bold`}>
                      {inst.badge}
                    </div>
                    <div>
                      <div className="text-xs font-bold">{inst.symbol}</div>
                      <div className="text-[11px] text-slate-400">{inst.name}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#38BDF8]">{inst.derivSymbol}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {activeSheet === 'settings' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Pengaturan Chart</h2>
              <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-[#1E2329] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between py-2 border-b border-white/10">
                <span>Tema Warna Candle</span>
                <select
                  value={candleTheme}
                  onChange={(e) =>
                    onUpdateSettings({
                      candleTheme: e.target.value as 'emerald-crimson' | 'monochrome-tv' | 'cyan-amber',
                      showEma
                    })
                  }
                  className="bg-[#0B0E11] border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="emerald-crimson">TradingView Classic (Hijau / Merah)</option>
                  <option value="monochrome-tv">Monokrom Pro (Putih / Gelap)</option>
                  <option value="cyan-amber">Cyber Cyan / Amber</option>
                </select>
              </label>
              <label className="flex items-center justify-between py-2">
                <span>Tampilkan EMA 20 &amp; EMA 50</span>
                <input
                  type="checkbox"
                  checked={showEma}
                  onChange={(e) => onUpdateSettings({ candleTheme, showEma: e.target.checked })}
                />
              </label>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
