import { NextResponse, type NextRequest } from 'next/server';

import { logOfferClick } from '@/lib/click-log';
import { affiliateUrlFor, isAllowedOutboundUrl, parseAffiliateTemplates } from '@/lib/outbound';

export const dynamic = 'force-dynamic';

/**
 * Redireciona para a página do produto na loja online do supermercado e registra o clique.
 * Só aceita destinos nos domínios dos supermercados acompanhados, para não virar um "open redirect".
 * Quando há um modelo de afiliado para a loja (AFFILIATE_LINK_TEMPLATES), o destino passa por ele.
 */
export async function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get('u') ?? '';

  if (!isAllowedOutboundUrl(target)) {
    return NextResponse.redirect(new URL('/', request.url), 302);
  }

  const affiliateUrl = affiliateUrlFor(target, parseAffiliateTemplates(process.env.AFFILIATE_LINK_TEMPLATES));
  const param = (name: string) => request.nextUrl.searchParams.get(name)?.slice(0, 100) ?? null;
  await logOfferClick(
    { supermarket: param('m'), city: param('c'), url: target.slice(0, 300), affiliate: affiliateUrl ? 'sim' : 'nao' },
    request
  );

  const response = NextResponse.redirect(affiliateUrl ?? target, 302);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
