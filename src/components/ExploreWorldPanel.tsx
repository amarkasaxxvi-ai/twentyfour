'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ECONOMIC_CALENDAR_EVENTS,
  GEOPOLITICAL_HOTSPOTS,
  analyzeFundamentalEvent
} from '@/lib/fundamental-robot';
import { ShieldAlert, Zap } from 'lucide-react';

const CONTINENTS: [number, number][][] = [
  [[-168, 65], [-140, 70], [-95, 72], [-60, 52], [-75, 25], [-95, 18], [-115, 32], [-125, 48]],
  [[-80, 10], [-35, -6], [-40, -23], [-55, -35], [-70, -54], [-76, -18]],
  [[-10, 36], [0, 50], [10, 58], [30, 68], [55, 62], [45, 42], [25, 38], [5, 43]],
  [[-17, 15], [10, 36], [34, 31], [50, 11], [40, -15], [20, -34], [12, -18], [-8, 5]],
  [[45, 42], [65, 70], [135, 68], [165, 60], [140, 35], [120, 22], [102, 2], [78, 8], [60, 24]],
  [[114, -22], [132, -12], [152, -26], [146, -38], [116, -34]]
];

export default function ExploreWorldPanel({ onJumpToPair }: { onJumpToPair: (sym: string) => void }) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedGeoId, setSelectedGeoId] = useState('washington');
  const [selectedEventId, setSelectedEventId] = useState('nfp-us-2026');

  const activeGeo = GEOPOLITICAL_HOTSPOTS.find((g) => g.id === selectedGeoId) || GEOPOLITICAL_HOTSPOTS[0];
  const activeEvent = ECONOMIC_CALENDAR_EVENTS.find((e) => e.id === selectedEventId) || ECONOMIC_CALENDAR_EVENTS[0];
  const verdict = analyzeFundamentalEvent(activeEvent);

  useEffect(() => {
    let rafId = 0;
    let phase = 0;

    const renderMap = () => {
      phase = (phase + 0.03) % (Math.PI * 2);
      const canvas = mapCanvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
          canvas.width = Math.round(rect.width * dpr);
          canvas.height = Math.round(rect.height * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const W = rect.width;
          const H = rect.height;
          ctx.fillStyle = '#0B0E11';
          ctx.fillRect(0, 0, W, H);

          // Latitude/Longitude Grid
          ctx.strokeStyle = 'rgba(255,255,255,0.04)';
          ctx.lineWidth = 1;
          for (let gx = 1; gx < 6; gx++) {
            ctx.beginPath();
            ctx.moveTo((W / 6) * gx, 0);
            ctx.lineTo((W / 6) * gx, H);
            ctx.stroke();
          }
          for (let gy = 1; gy < 4; gy++) {
            ctx.beginPath();
            ctx.moveTo(0, (H / 4) * gy);
            ctx.lineTo(W, (H / 4) * gy);
            ctx.stroke();
          }

          const project = (lon: number, lat: number) => ({
            x: ((lon + 180) / 360) * W,
            y: ((90 - lat) / 180) * H
          });

          // Dot-Matrix Landmass Projection
          ctx.fillStyle = 'rgba(132, 142, 156, 0.25)';
          for (const poly of CONTINENTS) {
            ctx.beginPath();
            poly.forEach(([lon, lat], i) => {
              const pt = project(lon, lat);
              if (i === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.closePath();
            ctx.fill();
          }

          const nodes = GEOPOLITICAL_HOTSPOTS.map((h) => ({ ...h, ...project(h.lon, h.lat) }));
          const hub = nodes[0];
          for (let i = 1; i < nodes.length; i++) {
            const t = nodes[i];
            ctx.beginPath();
            ctx.moveTo(hub.x, hub.y);
            ctx.quadraticCurveTo((hub.x + t.x) / 2, Math.min(hub.y, t.y) - 28, t.x, t.y);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.setLineDash([3, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          for (const n of nodes) {
            const isSel = n.id === selectedGeoId;
            const col = n.severity === 'HIGH' ? '#F6465D' : '#38BDF8';
            ctx.beginPath();
            ctx.arc(n.x, n.y, 7 + Math.sin(phase) * 3.5, 0, Math.PI * 2);
            ctx.strokeStyle = col;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(n.x, n.y, isSel ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fillStyle = isSel ? '#FFFFFF' : col;
            ctx.fill();

            ctx.font = '600 10px sans-serif';
            ctx.fillStyle = '#EAECEF';
            ctx.fillText(n.region, n.x + 8, n.y + 3);
          }
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderMap);
    };

    rafId = requestAnimationFrame(renderMap);
    return () => cancelAnimationFrame(rafId);
  }, [selectedGeoId]);

  return (
    <div className="max-w-4xl mx-auto p-3 pb-10 space-y-4">
      <section className="tv-surface border rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold tracking-wide text-white">PETA DUNIA GEOPOLITIK &amp; ALIRAN LIKUIDITAS GLOBAL</h3>
            <p className="text-[11px] text-slate-400">Pilih episentrum global untuk melihat dampaknya ke instrumen Deriv</p>
          </div>
          <span className="px-2 py-0.5 rounded bg-[#F6465D]/20 text-[#F6465D] text-[10px] font-mono font-bold shrink-0">
            {activeGeo.regime}
          </span>
        </div>

        <canvas
          ref={mapCanvasRef}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            for (const hs of GEOPOLITICAL_HOTSPOTS) {
              const px = ((hs.lon + 180) / 360) * rect.width;
              const py = ((90 - hs.lat) / 180) * rect.height;
              if (Math.hypot(x - px, y - py) <= 24) {
                setSelectedGeoId(hs.id);
                break;
              }
            }
          }}
          className="w-full h-56 rounded-xl border border-white/10 cursor-pointer"
        />

        <div className="flex flex-wrap gap-1.5">
          {GEOPOLITICAL_HOTSPOTS.map((hs) => (
            <button
              key={hs.id}
              type="button"
              onClick={() => setSelectedGeoId(hs.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                hs.id === selectedGeoId
                  ? 'bg-[#2962FF]/20 border-[#2962FF] text-white'
                  : 'bg-[#1E2329] border-white/10 text-slate-300'
              }`}
            >
              {hs.region}
            </button>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-[#0B0E11] border border-white/10 space-y-2">
          <div className="font-bold text-xs text-white">{activeGeo.name}</div>
          <p className="text-xs text-slate-300">{activeGeo.summary}</p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-400">Pair Terdampak:</span>
            {activeGeo.impactedPairs.map((pair) => (
              <button
                key={pair}
                type="button"
                onClick={() => onJumpToPair(pair)}
                className="px-2.5 py-0.5 rounded bg-[#2962FF]/20 text-[#38BDF8] font-mono text-[11px] font-bold"
              >
                {pair} →
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="tv-surface border rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold flex items-center gap-1.5">
            {verdict.whipsawDetected ? (
              <ShieldAlert className="w-4 h-4 text-[#F6465D]" />
            ) : (
              <Zap className="w-4 h-4 text-[#0ECB81]" />
            )}
            <span>MASTER FUNDAMENTAL EXECUTION ROBOT</span>
          </h3>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
              verdict.whipsawDetected ? 'bg-[#F6465D]/20 text-[#F6465D]' : 'bg-[#0ECB81]/20 text-[#0ECB81]'
            }`}
          >
            {verdict.whipsawDetected ? 'WHIPSAW 2-ARAH' : 'INSTANT NO WHIPSAW'}
          </span>
        </div>

        <div
          className={`p-3 rounded-xl border ${
            verdict.whipsawDetected
              ? 'bg-[#F6465D]/10 border-[#F6465D]/35'
              : 'bg-[#0ECB81]/10 border-[#0ECB81]/35'
          } space-y-2`}
        >
          <div className="text-xs font-bold text-white">{verdict.headline}</div>
          {verdict.whipsawDetected && verdict.leg1 && verdict.leg2 ? (
            <div className="grid sm:grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-[#0B0E11] border border-[#F6465D]/30">
                <div className="text-[10px] font-bold text-[#F6465D]">1. SAPUAN AWAL (WHIPSAW SPIKE)</div>
                <div className="font-mono text-xs font-bold text-white my-0.5">
                  {verdict.leg1.direction} (±{verdict.leg1.pips}p)
                </div>
                <p className="text-[11px] text-slate-300">{verdict.leg1.detail}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0B0E11] border border-[#0ECB81]/30">
                <div className="text-[10px] font-bold text-[#0ECB81]">2. ARAH EKSPANSI UTAMA</div>
                <div className="font-mono text-xs font-bold text-white my-0.5">
                  {verdict.leg2.direction} (±{verdict.leg2.pips}p)
                </div>
                <p className="text-[11px] text-slate-300">{verdict.leg2.detail}</p>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-[#0B0E11] border border-[#0ECB81]/30">
              <div className="font-mono text-xs font-bold text-[#0ECB81]">
                {verdict.action} • Potensi: ±{verdict.pips} Pips
              </div>
              <p className="text-xs text-slate-300 mt-1">{verdict.detail}</p>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <div className="text-xs font-semibold text-slate-400">Kalender Ekonomi High-Impact (Ketuk untuk Analisa Robot):</div>
          {ECONOMIC_CALENDAR_EVENTS.map((ev) => (
            <div
              key={ev.id}
              onClick={() => setSelectedEventId(ev.id)}
              className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 ${
                ev.id === selectedEventId
                  ? 'bg-[#2962FF]/15 border-[#2962FF]'
                  : 'bg-[#0B0E11] border-white/10'
              }`}
            >
              <div>
                <div className="text-[10px] text-slate-400">
                  <span className="font-mono text-[#F6465D] font-bold mr-2">{ev.time}</span>
                  {ev.dateGroup} • {ev.category}
                </div>
                <div className="text-xs font-bold text-white mt-0.5">{ev.title}</div>
                <div className="font-mono text-[11px] text-slate-300 mt-1 flex flex-wrap gap-3">
                  <span>Aktual: <strong className="text-[#0ECB81]">{ev.actual}</strong></span>
                  <span>Proyeksi: <strong>{ev.forecast}</strong></span>
                </div>
              </div>
              <span className="px-2 py-1 rounded bg-[#1E2329] text-[11px] font-semibold shrink-0">Analisa ›</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
