/** Domínios para os quais a rota /sair pode redirecionar (lojas online dos supermercados acompanhados). */
export const OUTBOUND_ALLOWED_DOMAINS = [
  'angeloni.com.br',
  'bistek.com.br',
  'giassi.com.br',
  'minhacooper.com.br',
  'atacadao.com.br',
  'superkoch.com.br',
  'osuper.com.br',
  'mmrosso.com',
  'moniari.com.br'
];

export function isAllowedOutboundUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.toLowerCase();
    return OUTBOUND_ALLOWED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

/** Link rastreado para uma oferta: /ir/[id] para o feed estático, /sair?u= para as lojas online da API. */
export function trackedOfferHref(offer: { sourceId?: string; productUrl?: string; supermarket: { name: string; city: string } }) {
  if (offer.sourceId) return `/ir/${encodeURIComponent(offer.sourceId)}`;
  if (!offer.productUrl || offer.productUrl.startsWith('manual://')) return undefined;
  if (!isAllowedOutboundUrl(offer.productUrl)) return offer.productUrl;

  const params = new URLSearchParams({ u: offer.productUrl, m: offer.supermarket.name, c: offer.supermarket.city });
  return `/sair?${params.toString()}`;
}
