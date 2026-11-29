export interface MacroEventItem {
  id: string;
  time: string;
  dateGroup: string;
  country: string;
  impact: 'HIGH' | 'MEDIUM';
  category: string;
  title: string;
  actual: string;
  forecast: string;
  previous: string;
  secondaryConflict: boolean;
  affectedPairs: string[];
}

export const GEOPOLITICAL_HOTSPOTS = [
  {
    id: 'washington',
    name: 'Washington D.C. — Federal Reserve & US Treasury',
    region: 'North America',
    lon: -77.04,
    lat: 38.91,
    severity: 'HIGH' as const,
    regime: 'FED RATE & NFP WATCH',
    impactedPairs: ['XAUUSD', 'US30', 'NAS100', 'BTCUSD'],
    summary: 'Ekspektasi kebijakan suku bunga riil AS & rilis NFP mengarahkan arus likuiditas institusional ke Emas, Nasdaq, dan Bitcoin.'
  },
  {
    id: 'middle-east',
    name: 'Selat Hormuz & Teluk Persia — Jalur Energi Global',
    region: 'Middle East',
    lon: 56.25,
    lat: 26.57,
    severity: 'HIGH' as const,
    regime: 'SUPPLY RISK PREMIUM',
    impactedPairs: ['UKOIL', 'XAUUSD'],
    summary: 'Risiko jalur distribusi minyak mentah dan disiplin kuota OPEC+ menjaga premi bullish pada Brent Crude (UKOIL) & XAUUSD.'
  },
  {
    id: 'frankfurt',
    name: 'Frankfurt — European Central Bank (ECB)',
    region: 'Europe',
    lon: 8.68,
    lat: 50.11,
    severity: 'MEDIUM' as const,
    regime: 'DISINFLATION EASING',
    impactedPairs: ['GER40', 'UK100', 'XAUUSD'],
    summary: 'Pelandaian inflasi Eurozone membuka ruang pelonggaran moneter ECB yang menopang indeks ekuitas Eropa (GER40).'
  },
  {
    id: 'tokyo',
    name: 'Tokyo — Bank of Japan (BoJ) Yield Curve',
    region: 'Asia Pacific',
    lon: 139.65,
    lat: 35.68,
    severity: 'HIGH' as const,
    regime: 'YEN CARRY LIQUIDITY',
    impactedPairs: ['NAS100', 'BTCUSD', 'XAUUSD'],
    summary: 'Penyesuaian imbal hasil obligasi pemerintah Jepang (JGB) memengaruhi likuiditas global lintas sesi Asia–New York.'
  }
];

export const ECONOMIC_CALENDAR_EVENTS: MacroEventItem[] = [
  {
    id: 'nfp-us-2026',
    time: '20:30',
    dateGroup: 'Sesi New York',
    country: 'US',
    impact: 'HIGH',
    category: 'Ketenagakerjaan',
    title: 'Non-Farm Payrolls (NFP) & Unemployment Rate',
    actual: '142K (Miss vs 185K)',
    forecast: '185K',
    previous: '212K',
    secondaryConflict: false,
    affectedPairs: ['XAUUSD', 'US30', 'NAS100', 'BTCUSD']
  },
  {
    id: 'cpi-us-core',
    time: '20:30',
    dateGroup: 'Sesi New York',
    country: 'US',
    impact: 'HIGH',
    category: 'Inflasi',
    title: 'US Core CPI (YoY) & Retail Sales Divergence',
    actual: 'CPI 3.4% (Hot) | Retail -0.4% (Weak)',
    forecast: '3.1%',
    previous: '3.2%',
    secondaryConflict: true,
    affectedPairs: ['XAUUSD', 'NAS100', 'SPX500', 'BTCUSD']
  },
  {
    id: 'eia-crude-inv',
    time: '22:30',
    dateGroup: 'Sesi Energi',
    country: 'US',
    impact: 'HIGH',
    category: 'Energi',
    title: 'EIA Crude Oil Inventories Change',
    actual: '-4.8M Barrels',
    forecast: '-1.2M',
    previous: '+0.9M',
    secondaryConflict: false,
    affectedPairs: ['UKOIL']
  }
];

export function analyzeFundamentalEvent(event: MacroEventItem) {
  if (event.secondaryConflict) {
    return {
      whipsawDetected: true,
      headline: 'PERINGATAN WHIPSAW 2-ARAH — TUNGGU SAPUAN LIKUIDITAS PERTAMA',
      leg1: {
        direction: 'SELL XAUUSD / BUY USD',
        pips: 145,
        detail: 'Algoritma HFT bereaksi instan terhadap headline CPI panas, menyapu Sell-Side Liquidity ±145 pips.'
      },
      leg2: {
        direction: 'BUY XAUUSD / SELL USD (ARAH UTAMA)',
        pips: 385,
        detail: 'Setelah likuiditas tersapu, pasar merespons kontraksi Retail Sales dengan ekspansi bullish utama ±385 pips.'
      }
    };
  }

  if (event.id === 'eia-crude-inv') {
    return {
      whipsawDetected: false,
      headline: 'EIA DRAWDOWN -4.8M — BUY UKOIL | INSTANT NO WHIPSAW',
      action: 'BUY UKOIL (BRENT CRUDE)',
      pips: 260,
      detail: 'Penarikan stok minyak mentah 4x lebih besar dari konsensus mendorong ekspansi searah ±260 pips tanpa whipsaw.'
    };
  }

  return {
    whipsawDetected: false,
    headline: 'NFP MISS SIGNIFIKAN — BUY XAUUSD & NAS100 | INSTANT NO WHIPSAW',
    action: 'BUY XAUUSD / BUY BTCUSD / SELL USD',
    pips: 400,
    detail: 'NFP aktual 142K di bawah proyeksi 185K tanpa data kontradiktif, memicu ekspansi bersih ±400 pips tanpa whipsaw.'
  };
}
