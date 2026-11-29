export interface InstrumentSpec {
  symbol: string;
  derivSymbol: string;
  name: string;
  category: 'COMMODITIES' | 'CRYPTO' | 'INDICES' | 'ENERGY';
  categoryLabel: string;
  badge: string;
  gradient: string;
  decimals: number;
  pipSize: number;
  maxSlPips: number;
  typicalAtr: number;
}

export interface TimeframeSpec {
  id: '5m' | '15m' | '30m' | '1H' | '4H' | '1D';
  label: string;
  granularity: number;
  horizonBars: number;
  horizonLabel: string;
}

export const TIMEFRAMES: TimeframeSpec[] = [
  { id: '5m', label: '5m', granularity: 300, horizonBars: 18, horizonLabel: '1 Jam 30 Menit' },
  { id: '15m', label: '15m', granularity: 900, horizonBars: 16, horizonLabel: '4 Jam' },
  { id: '30m', label: '30m', granularity: 1800, horizonBars: 16, horizonLabel: '8 Jam' },
  { id: '1H', label: '1H', granularity: 3600, horizonBars: 18, horizonLabel: '18 Jam' },
  { id: '4H', label: '4H', granularity: 14400, horizonBars: 15, horizonLabel: '2.5 Hari' },
  { id: '1D', label: '1D', granularity: 86400, horizonBars: 14, horizonLabel: '2 Minggu' }
];

export const DERIV_INSTRUMENTS: InstrumentSpec[] = [
  { symbol: 'XAUUSD', derivSymbol: 'frxXAUUSD', name: 'Gold / US Dollar', category: 'COMMODITIES', categoryLabel: 'Komoditas & Logam Mulia', badge: 'AU', gradient: 'from-amber-500 to-amber-700', decimals: 2, pipSize: 0.1, maxSlPips: 30, typicalAtr: 16.5 },
  { symbol: 'XAGUSD', derivSymbol: 'frxXAGUSD', name: 'Silver / US Dollar', category: 'COMMODITIES', categoryLabel: 'Komoditas & Logam Mulia', badge: 'AG', gradient: 'from-slate-400 to-slate-600', decimals: 3, pipSize: 0.01, maxSlPips: 25, typicalAtr: 0.65 },
  { symbol: 'XPTUSD', derivSymbol: 'frxXPTUSD', name: 'Platinum / US Dollar', category: 'COMMODITIES', categoryLabel: 'Komoditas & Logam Mulia', badge: 'PT', gradient: 'from-sky-400 to-blue-700', decimals: 2, pipSize: 0.1, maxSlPips: 35, typicalAtr: 12.2 },
  { symbol: 'XPDUSD', derivSymbol: 'frxXPDUSD', name: 'Palladium / US Dollar', category: 'COMMODITIES', categoryLabel: 'Komoditas & Logam Mulia', badge: 'PD', gradient: 'from-indigo-400 to-indigo-700', decimals: 2, pipSize: 0.1, maxSlPips: 40, typicalAtr: 16.0 },
  { symbol: 'BTCUSD', derivSymbol: 'cryBTCUSD', name: 'Bitcoin / US Dollar', category: 'CRYPTO', categoryLabel: 'Crypto Major (24/7 Live)', badge: '₿', gradient: 'from-orange-500 to-orange-700', decimals: 2, pipSize: 1.0, maxSlPips: 350, typicalAtr: 1450.0 },
  { symbol: 'ETHUSD', derivSymbol: 'cryETHUSD', name: 'Ethereum / US Dollar', category: 'CRYPTO', categoryLabel: 'Crypto Major (24/7 Live)', badge: 'Ξ', gradient: 'from-indigo-500 to-violet-800', decimals: 2, pipSize: 0.1, maxSlPips: 220, typicalAtr: 78.5 },
  { symbol: 'SOLUSD', derivSymbol: 'crySOLUSD', name: 'Solana / US Dollar', category: 'CRYPTO', categoryLabel: 'Crypto Major (24/7 Live)', badge: 'SOL', gradient: 'from-teal-400 to-purple-700', decimals: 2, pipSize: 0.01, maxSlPips: 280, typicalAtr: 6.4 },
  { symbol: 'XRPUSD', derivSymbol: 'cryXRPUSD', name: 'Ripple / US Dollar', category: 'CRYPTO', categoryLabel: 'Crypto Major (24/7 Live)', badge: 'XRP', gradient: 'from-sky-500 to-blue-900', decimals: 4, pipSize: 0.0001, maxSlPips: 180, typicalAtr: 0.055 },
  { symbol: 'BNBUSD', derivSymbol: 'cryBNBUSD', name: 'Binance Coin / US Dollar', category: 'CRYPTO', categoryLabel: 'Crypto Major (24/7 Live)', badge: 'BNB', gradient: 'from-yellow-500 to-amber-700', decimals: 2, pipSize: 0.1, maxSlPips: 95, typicalAtr: 14.2 },
  { symbol: 'US30', derivSymbol: 'OTC_DJI', name: 'Wall Street 30 (Dow Jones)', category: 'INDICES', categoryLabel: 'Indeks Utama (OTC)', badge: '30', gradient: 'from-blue-600 to-blue-800', decimals: 1, pipSize: 1.0, maxSlPips: 65, typicalAtr: 240.0 },
  { symbol: 'NAS100', derivSymbol: 'OTC_NDX', name: 'US Tech 100 (Nasdaq)', category: 'INDICES', categoryLabel: 'Indeks Utama (OTC)', badge: '100', gradient: 'from-cyan-500 to-cyan-800', decimals: 1, pipSize: 1.0, maxSlPips: 45, typicalAtr: 165.0 },
  { symbol: 'SPX500', derivSymbol: 'OTC_SPC', name: 'US 500 (S&P 500)', category: 'INDICES', categoryLabel: 'Indeks Utama (OTC)', badge: '500', gradient: 'from-rose-500 to-rose-800', decimals: 1, pipSize: 0.1, maxSlPips: 140, typicalAtr: 38.0 },
  { symbol: 'GER40', derivSymbol: 'OTC_GDAXI', name: 'Germany 40 (DAX)', category: 'INDICES', categoryLabel: 'Indeks Utama (OTC)', badge: 'DE', gradient: 'from-amber-500 to-red-700', decimals: 1, pipSize: 1.0, maxSlPips: 45, typicalAtr: 145.0 },
  { symbol: 'UK100', derivSymbol: 'OTC_FTSE', name: 'UK 100 (FTSE)', category: 'INDICES', categoryLabel: 'Indeks Utama (OTC)', badge: 'UK', gradient: 'from-blue-500 to-indigo-900', decimals: 1, pipSize: 1.0, maxSlPips: 30, typicalAtr: 58.0 },
  { symbol: 'UKOIL', derivSymbol: 'frxBROUSD', name: 'Brent Crude Oil', category: 'ENERGY', categoryLabel: 'Energi & Minyak Mentah', badge: 'OIL', gradient: 'from-emerald-500 to-emerald-800', decimals: 2, pipSize: 0.01, maxSlPips: 45, typicalAtr: 1.35 }
];

export function getInstrument(symbol: string): InstrumentSpec {
  return DERIV_INSTRUMENTS.find((item) => item.symbol === symbol) || DERIV_INSTRUMENTS[0];
}

export function getTimeframeMeta(tfId: string): TimeframeSpec {
  return TIMEFRAMES.find((tf) => tf.id === tfId) || TIMEFRAMES[3];
}

export function formatPrice(price: number, decimals = 2): string {
  if (!Number.isFinite(price) || price <= 0) return '—';
  return price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}
