import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/react';

import { ADSENSE_CLIENT, GA_ID, SITE_URL } from '@/lib/site';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'ClubMy Ofertas — menor preço nos supermercados de SC',
  description: 'Compare as ofertas dos encartes dos supermercados de Santa Catarina e encontre o menor preço.',
  icons: { icon: '/clubmy-logo.svg' },
  other: {
    // Verificação do site na Lomadee (programa de afiliados).
    lomadee: '2324685',
    // Meta tag de verificação do site no AdSense.
    ...(ADSENSE_CLIENT ? { 'google-adsense-account': ADSENSE_CLIENT } : {})
  }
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
        {ADSENSE_CLIENT ? (
          // Carrega o AdSense (inclui anúncios automáticos, se ativados no painel).
          <Script
            id="adsense"
            async
            strategy="afterInteractive"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          />
        ) : null}
        {GA_ID ? (
          <>
            <Script id="ga4-src" strategy="afterInteractive" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}');`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
