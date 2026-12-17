import { ADSENSE_CLIENT } from '@/lib/site';

export const dynamic = 'force-static';

/** Gera o ads.txt exigido pelo AdSense a partir de NEXT_PUBLIC_ADSENSE_CLIENT. */
export function GET() {
  const publisherId = ADSENSE_CLIENT.replace(/^ca-/, '');
  const body = publisherId ? `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n` : '# AdSense ainda não configurado\n';

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}
