import type { Metadata, Viewport } from 'next';
import { Poppins, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins'
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains'
});

export const metadata: Metadata = {
  title: 'AETHER QUANTUM — Institutional Market Analysis & Deriv Terminal',
  description: 'Terminal analisis pasar real-time Deriv berbasis TradingView Lightweight Charts, Proyeksi Deterministik, Robot Eksekusi RR 1:3, Orderbook DOM, dan Peta Geopolitik.'
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0B0E11'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${poppins.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[#0B0E11] text-[#EAECEF] font-sans antialiased overflow-hidden selection:bg-[#2962FF]/30">
        {children}
      </body>
    </html>
  );
}
