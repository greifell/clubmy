import { track } from '@vercel/analytics/server';
import { NextResponse, type NextRequest } from 'next/server';

import { findOfferSource } from '@/lib/offers-server';

export const dynamic = 'force-dynamic';

/**
 * Redireciona para o encarte da oferta e registra o clique.
 * Só redireciona para URLs que já estão no feed de ofertas (nunca para um destino vindo da query),
 * para não virar um "open redirect".
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const offer = findOfferSource(id);
  const home = new URL('/', request.url);

  if (!offer || !/^https?:\/\//i.test(offer.sourceUrl)) {
    return NextResponse.redirect(home, 302);
  }

  const event = {
    supermarket: offer.supermarketName,
    city: offer.city ?? 'Santa Catarina',
    product: offer.productName.slice(0, 100),
    productId: offer.productId,
    price: offer.price
  };

  // Aparece nos logs de runtime da Vercel.
  console.log(JSON.stringify({ event: 'offer_click', ...event, at: new Date().toISOString() }));

  try {
    // Eventos personalizados do Vercel Web Analytics (disponível nos planos pagos da Vercel).
    await track('offer_click', event, { request });
  } catch {
    // Falhar o registro nunca deve impedir o usuário de chegar ao encarte.
  }

  const response = NextResponse.redirect(offer.sourceUrl, 302);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
