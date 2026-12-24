'use client';

import type { ReactNode } from 'react';

import type { OfferClickInfo } from '@/lib/offer-click';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Link de saída para o encarte/loja. Ofertas do feed estático passam por /ir/[id] e as da API
 * (lojas online) por /sair; as duas rotas registram o clique no servidor. O evento também vai
 * para o GA4 quando configurado.
 *
 * Recebe o endereço já pronto e só os campos do evento (não a oferta inteira): por ser um componente
 * de cliente, tudo o que ele recebe vai junto no HTML de cada oferta.
 */
export function OfferLink({
  href,
  click,
  className,
  title,
  ariaLabel,
  children
}: {
  href: string;
  click: OfferClickInfo;
  className?: string;
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="nofollow sponsored noopener"
      title={title}
      aria-label={ariaLabel}
      className={className}
      onClick={() => {
        window.gtag?.('event', 'offer_click', { ...click, transport_type: 'beacon' });
      }}
    >
      {children}
    </a>
  );
}
