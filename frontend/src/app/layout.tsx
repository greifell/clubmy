import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'ClubMy Ofertas — menor preço nos supermercados de SC',
  description: 'Compare as ofertas dos encartes dos supermercados de Santa Catarina e encontre o menor preço.',
  icons: { icon: '/clubmy-logo.svg' }
};

export const viewport: Viewport = {
  themeColor: '#0f2a1b',
  width: 'device-width',
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
