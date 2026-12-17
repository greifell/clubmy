'use client';

import type { ReactNode } from 'react';

import type { Offer } from '@/lib/api';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Link de saída para o encarte/loja. Ofertas do feed estático passam pela rota /ir/[id],
 * que registra o clique no servidor; o evento também vai para o GA4 quando configurado.
 */
export function OfferLink({
  offer,
  className,
  title,
  ariaLabel,
  children
}: {
  offer: Offer;
  className?: string;
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const href = offer.sourceId ? `/ir/${encodeURIComponent(offer.sourceId)}` : offer.productUrl;
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="nofollow noopener"
      title={title}
      aria-label={ariaLabel}
      className={className}
      onClick={() => {
        window.gtag?.('event', 'offer_click', {
          supermarket: offer.supermarket.name,
          city: offer.supermarket.city,
          category: offer.product.category,
          product: offer.product.name.slice(0, 100),
          price: Number(offer.price),
          transport_type: 'beacon'
        });
      }}
    >
      {children}
    </a>
  );
}
