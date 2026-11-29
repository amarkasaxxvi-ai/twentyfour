'use client';

import React, { useState } from 'react';
import { DERIV_INSTRUMENTS, formatPrice, getInstrument } from '@/lib/instruments';
import { TickerInfo } from '@/hooks/useDerivFeed';
import { Flag, Search } from 'lucide-react';

interface Props {
  activeSymbol: string;
  tickers: Record<string, TickerInfo>;
  flags: Record<string, string>;
  onToggleFlag: (symbol: string) => void;
  onSelectSymbol: (symbol: string) => void;
  onOpenSearch: () => void;
}

export default function WatchlistPanel({
  activeSymbol,
  tickers,
  flags,
  onToggleFlag,
  onSelectSymbol,
  onOpenSearch
}: Props) {
  const [flagFilter, setFlagFilter] = useState<string>('ALL');
  const activeInst = getInstrument(activeSymbol);
  const activeTicker = tickers[activeSymbol];

  const categories: { key: string; label: string }[] = [
    { key: 'COMMODITIES', label: 'Komoditas & Logam Mulia' },
    { key: 'CRYPTO', label: 'Crypto (24/7 Live)' },
    { key: 'INDICES', label: 'Indeks Utama (OTC)' },
    { key: 'ENERGY', label: 'Energi & Minyak Mentah' }
  ];

  const visibleList = DERIV_INSTRUMENTS.filter((inst) =>
    flagFilter === 'ALL' ? true : flags[inst.symbol] === flagFilter
  );

  const currP = activeTicker?.price || 0;
  const low24 = activeTicker?.low24 || currP;
  const high24 = activeTicker?.high24 || currP;
  const rangePct = high24 > low24 ? Math.max(5, Math.min(95, ((currP - low24) / (high24 - low24)) * 100)) : 50;

  return (
    <div className="flex flex-col h-full bg-[#0B0E11] border-l border-white/10 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
        <span className="text-sm font-bold tracking-tight">Daftar Pantau Deriv</span>
        <button
          type="button"
          onClick={onOpenSearch}
          className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-slate-300 active:scale-95"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/5 overflow-x-auto shrink-0">
        {[
          { id: 'ALL', label: 'Semua', color: '#E2E8F0' },
          { id: '#F43F5E', label: 'Merah', color: '#F43F5E' },
          { id: '#F59E0B', label: 'Oranye', color: '#F59E0B' },
          { id: '#10B981', label: 'Hijau', color: '#10B981' },
          { id: '#38BDF8', label: 'Biru', color: '#38BDF8' }
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFlagFilter(f.id)}
            style={{ color: f.color }}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
              flagFilter === f.id ? 'bg-white/15' : 'bg-white/5'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y divide-y divide-white/5">
        {categories.map((cat) => {
          const items = visibleList.filter((i) => i.category === cat.key);
          if (items.length === 0) return null;
          return (
            <div key={cat.key}>
              <div className="flex justify-between px-4 py-2 bg-[#131722] text-[11px] font-semibold text-slate-400">
                <span>{cat.label}</span>
                <span>{items.length}</span>
              </div>
              {items.map((inst) => {
                const t = tickers[inst.symbol];
                const price = t?.price || 0;
                const change = t?.change || 0;
                const changePct = t?.changePct || 0;
                const isUp = change >= 0;
                const isActive = inst.symbol === activeSymbol;
                const fColor = flags[inst.symbol];

                return (
                  <div
                    key={inst.symbol}
                    onClick={() => onSelectSymbol(inst.symbol)}
                    className={`flex items-center justify-between px-4 py-3 cursor-pointer active:bg-white/10 ${
                      isActive ? 'bg-[#1E2329]' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFlag(inst.symbol);
                        }}
                        className="p-1 -ml-1"
                      >
                        <Flag className="w-3.5 h-3.5" style={{ color: fColor || '#475569', fill: fColor || 'none' }} />
                      </button>
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${inst.gradient} flex items-center justify-center text-[10px] font-bold text-white shrink-0`}>
                        {inst.badge}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[13px] font-bold text-white">
                          <span>{inst.symbol}</span>
                          {t?.isLiveDeriv && <span className="w-1.5 h-1.5 rounded-full bg-[#0ECB81]" />}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{inst.name}</div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-[13px] font-bold text-white">{formatPrice(price, inst.decimals)}</div>
                      <div className={`text-[11px] ${isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                        {price > 0
                          ? `${isUp ? '+' : ''}${formatPrice(change, inst.decimals)} (${isUp ? '+' : ''}${changePct.toFixed(2)}%)`
                          : 'Memuat Deriv...'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="p-3.5 border-t border-white/10 bg-[#131722] shrink-0 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold">
            {activeInst.symbol} <span className="text-slate-400 font-mono">({activeInst.derivSymbol})</span>
          </span>
          <span className="text-[#0ECB81] font-mono text-[11px] font-bold">MAX SL: {activeInst.maxSlPips}p</span>
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 font-mono tabular-nums">
          <span>L: {formatPrice(low24, activeInst.decimals)}</span>
          <span>H: {formatPrice(high24, activeInst.decimals)}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full bg-[#38BDF8]" style={{ width: `${rangePct}%` }} />
        </div>
      </div>
    </div>
  );
}
