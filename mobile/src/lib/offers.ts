// Dados e regras de ofertas do app. A lógica segue frontend/src/lib/api.ts (o site):
// mesmas categorias, mesma conversão das ofertas da API e mesmos filtros.
// Se mudar uma regra lá, mude aqui também.

import { formatBRL, normalizeText } from './text';

export { formatBRL, normalizeText };

export const SITE_URL = 'https://www.clubmy.com.br';
export const API_URL = 'https://api.clubmy.com.br';

const REQUEST_TIMEOUT_MS = 30_000;

export type Offer = {
  id: string;
  price: string;
  imageUrl?: string;
  productUrl?: string;
  /** productId do JSON estático; o link /ir/[id] do site registra o clique. */
  sourceId?: string;
  expiresAt?: string;
  product: { name: string; category: string };
  supermarket: { name: string; city: string; state: string };
};

type VtexOffer = {
  productId: string;
  productName: string;
  description: string;
  supermarketName: string;
  city: string | null;
  price: number;
  available: boolean;
  validFrom: string | null;
  validUntil: string | null;
  sourceUrl: string;
  imageUrl: string | null;
  categories: string[];
  status: 'active' | 'expired' | 'active_uncertain';
};

type ApiOffer = Omit<Offer, 'id' | 'sourceId'> & { id: number };

export type Filters = {
  city?: string;
  supermarket?: string;
  category?: string;
  search?: string;
};


const ANGELONI_COVERAGE_CITIES = new Set(
  [
    'Florianópolis',
    'Joinville',
    'Blumenau',
    'Balneário Camboriú',
    'Criciúma',
    'Itajaí',
    'São José',
    'Brusque',
    'Jaraguá do Sul',
    'Araranguá',
    'Lages',
    'Biguaçu',
    'Porto Belo',
    'Içara'
  ].map(normalizeText)
);

function isAngeloniAvailableInCity(city: string) {
  return ANGELONI_COVERAGE_CITIES.has(normalizeText(city));
}

const GENERIC_CATEGORIES = new Set(['ofertas', 'supermercado', 'oferta']);

const CATEGORY_RULES: [string, RegExp][] = [
  ['Bebidas', /\b(cerveja|chopp|refrigerante|refri|suco|agua mineral|agua de coco|energetico|vinho|espumante|sidra|vodka|gin|whisky|bitter|cachaca|bebida adocada|ice|cha gelado|isotonico)\b/],
  ['Higiene e Beleza', /\b(sabonete|shampoo|condicionador|creme dental|escova dental|desodorante|absorvente|fralda|papel higienico|hidratante|aparelho de barbear)\b/],
  ['Limpeza', /\b(sabao|detergente|amaciante|agua sanitaria|alvejante|desinfetante|saponaceo|limpador|esponja|lava roupas|multiuso|vanish|radium)\b/],
  ['Padaria e Biscoitos', /\b(pao|bisnaguinha|biscoito|bolacha|cookie|wafer|panettone|bolo|torrada|rosca|club social)\b/],
  ['Mercearia', /\b(chocolate|chocolates|bombom|bombons|confeito|confeitos|bala|balas|chiclete|pirulito|picole|sorvete)\b/],
  ['Frios e Laticínios', /\b(queijo|requeijao|iogurte|bebida lactea|leite|manteiga|margarina|creme de leite|nata|presunto|mortadela|salame|fiambre|lanche fatiado|apresuntado)\b/],
  ['Carnes', /\b(carne|frango|bovin|suin|linguica|hamburguer|bacon|bacalhau|peixe|camarao|file|costela|picanha|empanado|salsicha|lombo)\b/],
  ['Hortifruti', /\b(banana|maca|laranja|tomate|batata|cebola|alface|cenoura|limao|abacaxi|mamao|uva|melancia)\b/],
  ['Mercearia', /\b(arroz|feijao|acucar|cafe|oleo|azeite|farinha|massa|macarrao|fettuccine|tempero|extrato|molho|vinagre|doce|adocante|aveia|granola|cappuccino|achocolatado|sal|milho|ervilha|atum|sardinha|maionese|ketchup)\b/]
];

function inferCategoryFromName(value: string) {
  const name = normalizeText(value);
  return CATEGORY_RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? 'Outros';
}

const API_CATEGORY_LABELS: Record<string, string> = {
  BEBIDAS: 'Bebidas',
  LIMPEZA: 'Limpeza',
  HIGIENE: 'Higiene e Beleza'
};

function normalizeApiOffer(offer: ApiOffer): Offer {
  const declared = offer.product.category;
  let category = API_CATEGORY_LABELS[declared] ?? inferCategoryFromName(offer.product.name);
  if (declared === 'ALIMENTOS' && category === 'Outros') category = 'Mercearia';

  return {
    id: `api-${offer.id}`,
    price: String(offer.price),
    imageUrl: offer.imageUrl,
    productUrl: offer.productUrl,
    expiresAt: offer.expiresAt,
    product: { name: offer.product.name, category },
    supermarket: offer.supermarket
  };
}

const localFilePathPattern = /\b[A-Za-z]:[\\/]|\\{1,2}|\b(?:Meu Drive|Banco de Imagens|Clientes Winer|WINER)\b/i;
const imageFilePattern = /\.(?:png|jpe?g|webp|gif|bmp|tiff?)\b/i;

function cleanStaticProductName(value: string) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  if (localFilePathPattern.test(normalized) || imageFilePattern.test(normalized)) {
    const fileName = normalized.replace(/\//g, '\\').split('\\').filter(Boolean).pop() ?? '';
    return fileName
      .replace(imageFilePattern, '')
      .replace(/[_-]+/g, ' ')
      .replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return normalized;
}

function vtexToOffer(item: VtexOffer, index: number): Offer {
  const declared = item.categories[item.categories.length - 1];
  const category =
    declared && !GENERIC_CATEGORIES.has(normalizeText(declared))
      ? declared
      : inferCategoryFromName(`${item.productName} ${item.description}`);

  return {
    id: `enc-${item.productId || index}`,
    price: String(item.price),
    imageUrl: item.imageUrl ?? undefined,
    productUrl: item.sourceUrl,
    sourceId: item.productId,
    expiresAt: item.validUntil ?? undefined,
    product: {
      name: cleanStaticProductName(item.productName) || cleanStaticProductName(item.description) || 'Produto em oferta',
      category
    },
    supermarket: { name: item.supermarketName, city: item.city ?? 'Santa Catarina', state: 'SC' }
  };
}

function isExpired(date?: string | null) {
  if (!date) return false;
  return new Date(`${date.slice(0, 10)}T23:59:59-03:00`).getTime() < Date.now();
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`${url} respondeu ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Ofertas dos encartes (o mesmo arquivo que o site usa). */
async function fetchFlyerOffers(): Promise<{ offers: Offer[]; generatedAt: string | null }> {
  const data = await getJson<{ generatedAt?: string; items?: VtexOffer[] }>(`${SITE_URL}/data/offers-vtex.json`);
  const offers = (data.items ?? [])
    .filter((item) => item.available && item.status !== 'expired' && !isExpired(item.validUntil))
    .map(vtexToOffer);
  return { offers, generatedAt: data.generatedAt ?? null };
}

/** Ofertas das lojas online (Angeloni, Giassi, Bistek, Cooper, Atacadão, Koch). Com busca, a API também consulta os mercados na hora. */
const API_PAGE_SIZE = 2000;
const API_MAX_PAGES = 25;

/**
 * A API entrega as ofertas em páginas; pede uma de cada vez até "hasMore" vir falso.
 * Uma API antiga (sem paginação) responde tudo de uma vez, sem "hasMore", e o laço para na primeira.
 */
async function fetchApiOffers(params: Record<string, string | undefined> = {}): Promise<Offer[]> {
  const query = Object.entries(params)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`);
  const all: ApiOffer[] = [];

  for (let page = 1; page <= API_MAX_PAGES; page += 1) {
    const pageQuery = [...query, `page=${page}`, `pageSize=${API_PAGE_SIZE}`].join('&');
    const data = await getJson<{ offers?: ApiOffer[]; hasMore?: boolean }>(`${API_URL}/offers?${pageQuery}`);
    all.push(...(data.offers ?? []));
    if (!data.hasMore) break;
  }

  return all.filter((offer) => !isExpired(offer.expiresAt)).map(normalizeApiOffer);
}

/**
 * Categorias da API em que pode estar uma categoria do app.
 * Bebidas, Limpeza e Higiene têm categoria própria na API; as seções de alimentos
 * e "Outros" saem de ALIMENTOS e OUTROS, separadas pelo nome do produto.
 */
function apiCategoriesFor(category: string) {
  const own = Object.entries(API_CATEGORY_LABELS).find(([, label]) => label === category)?.[0];
  return own ? [own] : ['ALIMENTOS', 'OUTROS'];
}

/**
 * Ofertas da API já filtradas no servidor por cidade, mercado e categoria.
 * A API devolve no máximo 5.000 ofertas; sem isso, um filtro aplicado só no celular
 * perderia as ofertas que ficaram fora desse limite. (Mesma lógica do site.)
 */
export async function fetchFilteredApiOffers(filters: Pick<Filters, 'city' | 'supermarket' | 'category'>) {
  const base = { city: filters.city, supermarket: filters.supermarket };
  if (!filters.category) return fetchApiOffers(base);
  const category = filters.category;
  const lists = await Promise.all(
    apiCategoriesFor(category).map((apiCategory) => fetchApiOffers({ ...base, category: apiCategory }))
  );
  return lists.flat().filter((offer) => offer.product.category === category);
}

function offerKey(offer: Offer) {
  return [
    offer.supermarket.name,
    offer.supermarket.city,
    normalizeText(offer.product.name),
    Number(offer.price).toFixed(2)
  ].join('|');
}

/** Junta listas sem repetir a mesma oferta (mesmo mercado, cidade, nome e preço). */
export function mergeOffers(...lists: Offer[][]) {
  const merged = new Map<string, Offer>();
  for (const list of lists) {
    for (const offer of list) {
      const key = offerKey(offer);
      if (!merged.has(key)) merged.set(key, offer);
    }
  }
  return Array.from(merged.values());
}

export type Catalog = { offers: Offer[]; generatedAt: string | null; apiAvailable: boolean };

/** Carrega tudo: encartes + lojas online. Se uma das fontes falhar, segue com a outra. */
export async function loadCatalog(): Promise<Catalog> {
  const [flyers, api] = await Promise.allSettled([fetchFlyerOffers(), fetchApiOffers()]);

  if (flyers.status === 'rejected' && api.status === 'rejected') {
    throw new Error('Sem conexão com o ClubMy');
  }

  return {
    offers: mergeOffers(
      api.status === 'fulfilled' ? api.value : [],
      flyers.status === 'fulfilled' ? flyers.value.offers : []
    ),
    generatedAt: flyers.status === 'fulfilled' ? flyers.value.generatedAt : null,
    apiAvailable: api.status === 'fulfilled'
  };
}

/** Busca na hora nos sites dos mercados (pela API). Erros viram lista vazia: o app segue com o que já tem. */
export async function searchLive(search: string): Promise<Offer[]> {
  if (normalizeText(search).trim().length < 3) return [];
  try {
    return await fetchApiOffers({ search });
  } catch {
    return [];
  }
}

/** Cada palavra de 3+ letras precisa aparecer no nome, em qualquer ordem ("sonho valsa"). */
function matchesSearch(name: string, search: string) {
  const words = normalizeText(search).split(/\s+/).filter((word) => word.length >= 3);
  const target = normalizeText(name);
  if (words.length === 0) return target.includes(normalizeText(search).trim());
  return words.every((word) => target.includes(word));
}

export function applyFilters(offers: Offer[], filters: Filters) {
  return offers
    .filter((offer) => {
      if (
        filters.city &&
        offer.supermarket.city !== filters.city &&
        !(offer.supermarket.name === 'Angeloni' && isAngeloniAvailableInCity(filters.city))
      ) {
        return false;
      }
      if (filters.supermarket && offer.supermarket.name !== filters.supermarket) return false;
      if (filters.category && offer.product.category !== filters.category) return false;
      if (filters.search && !matchesSearch(offer.product.name, filters.search)) return false;
      return true;
    })
    .map((offer) =>
      filters.city && offer.supermarket.name === 'Angeloni' && offer.supermarket.city !== filters.city
        ? { ...offer, supermarket: { ...offer.supermarket, city: filters.city } }
        : offer
    );
}

function normalizeProductText(value: string) {
  return normalizeText(value)
    .replace(/[^\w\s,.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Mesmo produto (pelo nome) em vários mercados: fica o mais barato, como no site. */
export function displayKey(offer: Offer) {
  return normalizeProductText(offer.product.name);
}

function pickCheaper(current: Offer, candidate: Offer) {
  const diff = Number(candidate.price) - Number(current.price);
  if (diff !== 0) return diff < 0 ? candidate : current;
  return candidate.supermarket.name.localeCompare(current.supermarket.name, 'pt-BR') < 0 ? candidate : current;
}

export function summarize(offers: Offer[]) {
  const map = new Map<string, Offer>();
  for (const offer of offers) {
    const key = displayKey(offer);
    const existing = map.get(key);
    map.set(key, existing ? pickCheaper(existing, offer) : offer);
  }
  return Array.from(map.values()).sort(
    (a, b) => Number(a.price) - Number(b.price) || a.product.name.localeCompare(b.product.name, 'pt-BR')
  );
}

/** Mesmo produto em cada mercado/cidade, do mais barato ao mais caro (tela "Comparar"). */
export function compareAcrossMarkets(offers: Offer[], target: Offer) {
  const key = displayKey(target);
  const byMarket = new Map<string, Offer>();
  for (const offer of offers) {
    if (displayKey(offer) !== key) continue;
    const marketKey = `${normalizeText(offer.supermarket.name)}|${normalizeText(offer.supermarket.city)}`;
    const existing = byMarket.get(marketKey);
    byMarket.set(marketKey, existing ? pickCheaper(existing, offer) : offer);
  }
  const list = Array.from(byMarket.values());
  return (list.length > 0 ? list : [target]).sort((a, b) => Number(a.price) - Number(b.price));
}

const GENERIC_COMPARE_WORDS = new Set([
  'cerveja', 'lager', 'puro', 'malte', 'produto', 'bebida', 'bebidas', 'refrigerante',
  'lata', 'garrafa', 'long', 'neck', 'descartavel'
]);

/** Palavra principal do produto, usada para buscar o mesmo item nos mercados. */
export function compareSearchTerm(name: string) {
  return (
    normalizeProductText(name)
      .split(' ')
      .filter((word) => word.length > 2)
      .find((word) => !GENERIC_COMPARE_WORDS.has(word)) ?? name
  );
}

const OUTBOUND_ALLOWED_DOMAINS = [
  'angeloni.com.br', 'bistek.com.br', 'giassi.com.br', 'superkoch.com.br', 'osuper.com.br', 'mmrosso.com', 'moniari.com.br'
];

function isAllowedOutboundUrl(value: string) {
  const match = /^https?:\/\/([^/:?#]+)/i.exec(value);
  if (!match) return false;
  const host = match[1].toLowerCase();
  return OUTBOUND_ALLOWED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * Link para ver a oferta no encarte ou na loja. Passa pelas mesmas rotas do site (/ir e /sair),
 * que registram o clique antes de redirecionar.
 */
export function offerLink(offer: Offer): string | null {
  if (offer.sourceId) return `${SITE_URL}/ir/${encodeURIComponent(offer.sourceId)}`;
  if (!offer.productUrl || offer.productUrl.startsWith('manual://')) return null;
  if (!isAllowedOutboundUrl(offer.productUrl)) return offer.productUrl;

  const params = [
    ['u', offer.productUrl],
    ['m', offer.supermarket.name],
    ['c', offer.supermarket.city]
  ]
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `${SITE_URL}/sair?${params}`;
}

/** Dias até o fim da validade (0 = vence hoje). */
export function daysUntil(date?: string) {
  if (!date) return null;
  const end = new Date(`${date.slice(0, 10)}T23:59:59`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((end.getTime() - today.getTime()) / 86_400_000);
}

