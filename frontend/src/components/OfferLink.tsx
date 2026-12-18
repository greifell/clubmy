'use client';

import type { ReactNode } from 'react';

import type { Offer } from '@/lib/api';
import { trackedOfferHref } from '@/lib/outbound';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Link de saída para o encarte/loja. Ofertas do feed estático passam por /ir/[id] e as da API
 * (lojas online) por /sair; as duas rotas registram o clique no servidor. O evento também vai
 * para o GA4 quando configurado.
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
  const href = trackedOfferHref(offer);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="nofollow sponsored noopener"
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
