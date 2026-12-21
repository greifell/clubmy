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

/**
 * Modelos de link de afiliado por domínio de loja, lidos de AFFILIATE_LINK_TEMPLATES (só no servidor).
 * Formato: JSON com o domínio como chave e o modelo como valor. No modelo, {url} vira a URL do
 * produto codificada (encodeURIComponent) e {url_raw} vira a URL sem codificar. Exemplo:
 *
 *   {"angeloni.com.br": "https://www.awin1.com/cread.php?awinmid=123&awinaffid=456&ued={url}"}
 *
 * Sem a variável, ou sem modelo para o domínio, o clique segue direto para a loja.
 */
const SUPPORTED_TOKENS = new Set(['{url}', '{url_raw}']);

/** Aceita só modelos com {url} ou {url_raw} e nenhum outro marcador (ex.: um {url_destino} com erro de digitação). */
function isValidTemplate(template: string) {
  const tokens = template.match(/\{[^{}]*\}/g) ?? [];
  return tokens.length > 0 && tokens.every((token) => SUPPORTED_TOKENS.has(token));
}

export function parseAffiliateTemplates(raw: string | undefined): Record<string, string> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const templates: Record<string, string> = {};
    for (const [domain, template] of Object.entries(parsed)) {
      if (typeof template === 'string' && isValidTemplate(template)) {
        templates[domain.toLowerCase()] = template;
      } else {
        console.warn(`[afiliados] Modelo ignorado para ${domain}: use {url} ou {url_raw}, sem outros marcadores.`);
      }
    }
    return templates;
  } catch {
    console.warn('[afiliados] AFFILIATE_LINK_TEMPLATES não é um JSON válido; links seguem sem afiliado.');
    return {};
  }
}

export function affiliateUrlFor(target: string, templates: Record<string, string>): string | null {
  let host: string;
  try {
    host = new URL(target).hostname.toLowerCase();
  } catch {
    return null;
  }

  // O domínio mais específico vence (ex.: "super.angeloni.com.br" antes de "angeloni.com.br").
  const domain = Object.keys(templates)
    .filter((d) => host === d || host.endsWith(`.${d}`))
    .sort((a, b) => b.length - a.length)[0];
  if (!domain) return null;

  const url = templates[domain].replaceAll('{url_raw}', target).replaceAll('{url}', encodeURIComponent(target));
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
