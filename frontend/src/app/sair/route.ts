import { NextResponse, type NextRequest } from 'next/server';

import { logOfferClick } from '@/lib/click-log';
import { isAllowedOutboundUrl } from '@/lib/outbound';

export const dynamic = 'force-dynamic';

/**
 * Redireciona para a página do produto na loja online do supermercado e registra o clique.
 * Só aceita destinos nos domínios dos supermercados acompanhados, para não virar um "open redirect".
 */
export async function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get('u') ?? '';

  if (!isAllowedOutboundUrl(target)) {
    return NextResponse.redirect(new URL('/', request.url), 302);
  }

  const param = (name: string) => request.nextUrl.searchParams.get(name)?.slice(0, 100) ?? null;
  await logOfferClick({ supermarket: param('m'), city: param('c'), url: target.slice(0, 300) }, request);

  const response = NextResponse.redirect(target, 302);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
