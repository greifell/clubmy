import axios from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
});

export type Offer = {
  id: number;
  price: string;
  imageUrl?: string;
  productUrl?: string;
  /** productId do JSON estático; usado pela rota /ir/[id] para registrar cliques. */
  sourceId?: string;
  createdAt: string;
  expiresAt?: string;
  product: {
    name: string;
    category: string;
  };
  supermarket: {
    name: string;
    city: string;
    state: string;
  };
};

export type VtexOffersFile = {
  generatedAt: string;
  total: number;
  items: VtexOffer[];
};

export type VtexOffer = {
  productId: string;
  productName: string;
  brand: string | null;
  description: string;
  supermarketName: string;
  seller: string;
  city: string | null;
  price: number;
  listPrice: number | null;
  available: boolean;
  validFrom: string | null;
  validUntil: string | null;
  sourceUrl: string;
  imageUrl: string | null;
  categories: string[];
  rawText: string;
  confidenceScore: number;
  status: 'active' | 'expired' | 'active_uncertain';
};

export type OfferFilters = {
  city?: string;
  category?: string;
  supermarket?: string;
  search?: string;
};

export type StaticOfferFeed = {
  generatedAt: string | null;
  offers: Offer[];
};

export type Region = {
  city: string;
  state: string;
};

export type SupermarketOption = {
  id: number;
  name: string;
  city: string;
  state: string;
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

export function isAngeloniAvailableInCity(city: string) {
  return ANGELONI_COVERAGE_CITIES.has(normalizeText(city));
}

export function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const CANONICAL_CITIES = new Map([['camboriu', 'Camboriú']]);

/** As fontes escrevem a mesma cidade com e sem acento; usa sempre a grafia oficial. */
export function canonicalCity(city: string) {
  return CANONICAL_CITIES.get(normalizeText(city).trim()) ?? city.trim();
}

/** Uma entrada por cidade; entre duas grafias, fica a que tem acento. */
function uniqueRegions(regions: Region[]) {
  const unique = new Map<string, Region>();

  for (const region of regions) {
    const city = canonicalCity(region.city);
    const key = `${normalizeText(city)}-${region.state}`;
    const current = unique.get(key);
    const hasAccent = (value: string) => value.toLowerCase() !== normalizeText(value);
    if (!current || (!hasAccent(current.city) && hasAccent(city))) unique.set(key, { ...region, city });
  }

  return Array.from(unique.values());
}

const localFilePathPattern = /\b[A-Za-z]:[\\/]|\\{1,2}|\b(?:Meu Drive|Banco de Imagens|Clientes Winer|WINER)\b/i;
const imageFilePattern = /\.(?:png|jpe?g|webp|gif|bmp|tiff?)\b/i;

function cleanStaticProductName(value: string) {
  const normalized = value.replace(/\s+/g, ' ').trim();

  if (!normalized) return '';

  if (localFilePathPattern.test(normalized) || imageFilePattern.test(normalized)) {
    const fileName = normalized.replace(/\//g, '\\').split('\\').filter(Boolean).at(-1) ?? '';

    return fileName
      .replace(imageFilePattern, '')
      .replace(/[_-]+/g, ' ')
      .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return normalized;
}

const GENERIC_CATEGORIES = new Set(['ofertas', 'supermercado', 'oferta']);

// Encartes não trazem categoria; inferimos pelo nome para permitir filtrar por seção.
const CATEGORY_RULES: [string, RegExp][] = [
  ['Bebidas', /\b(cerveja|chopp|refrigerante|refri|suco|agua mineral|agua de coco|energetico|vinho|espumante|sidra|vodka|gin|whisky|bitter|cachaca|bebida adocada|ice|cha gelado|isotonico)\b/],
  ['Higiene e Beleza', /\b(sabonete|shampoo|condicionador|creme dental|escova dental|desodorante|absorvente|fralda|papel higienico|hidratante|aparelho de barbear)\b/],
  ['Limpeza', /\b(sabao|detergente|amaciante|agua sanitaria|alvejante|desinfetante|saponaceo|limpador|esponja|lava roupas|multiuso|vanish|radium)\b/],
  ['Padaria e Biscoitos', /\b(pao|bisnaguinha|biscoito|bolacha|cookie|wafer|panettone|bolo|torrada|rosca|club social)\b/],
  // Doces antes de Frios, para "chocolate ao leite" não virar laticínio.
  ['Mercearia', /\b(chocolate|chocolates|bombom|bombons|confeito|confeitos|bala|balas|chiclete|pirulito|picole|sorvete)\b/],
  ['Frios e Laticínios', /\b(queijo|requeijao|iogurte|bebida lactea|leite|manteiga|margarina|creme de leite|nata|presunto|mortadela|salame|fiambre|lanche fatiado|apresuntado)\b/],
  ['Carnes', /\b(carne|frango|bovin|suin|linguica|hamburguer|bacon|bacalhau|peixe|camarao|file|costela|picanha|empanado|salsicha|lombo)\b/],
  ['Hortifruti', /\b(banana|maca|laranja|tomate|batata|cebola|alface|cenoura|limao|abacaxi|mamao|uva|melancia)\b/],
  ['Mercearia', /\b(arroz|feijao|acucar|cafe|oleo|azeite|farinha|massa|macarrao|fettuccine|tempero|extrato|molho|vinagre|doce|adocante|aveia|granola|cappuccino|achocolatado|sal|milho|ervilha|atum|sardinha|maionese|ketchup)\b/]
];

export function inferCategoryFromName(value: string) {
  const name = normalizeText(value);
  return CATEGORY_RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? 'Outros';
}

/** Categorias da API (enum do Prisma) no formato usado no site. ALIMENTOS e OUTROS são inferidas pelo nome. */
const API_CATEGORY_LABELS: Record<string, string> = {
  BEBIDAS: 'Bebidas',
  LIMPEZA: 'Limpeza',
  HIGIENE: 'Higiene e Beleza'
};

/**
 * A API manda a categoria em maiúsculas (BEBIDAS, ALIMENTOS...), os encartes no formato do site
 * (Bebidas, Mercearia...). Converte para o formato do site, para não haver "BEBIDAS" e "Bebidas".
 */
export function normalizeApiOffer(offer: Offer): Offer {
  const declared = offer.product.category;
  let category = API_CATEGORY_LABELS[declared] ?? inferCategoryFromName(offer.product.name);

  // Alimento que não casou com nenhuma seção específica (chocolate, bombom...) fica em Mercearia.
  if (declared === 'ALIMENTOS' && category === 'Outros') category = 'Mercearia';

  return {
    ...offer,
    product: { ...offer.product, category },
    supermarket: { ...offer.supermarket, city: canonicalCity(offer.supermarket.city) }
  };
}

function inferCategory(item: VtexOffer) {
  const declared = item.categories.at(-1);
  if (declared && !GENERIC_CATEGORIES.has(normalizeText(declared))) return declared;

  return inferCategoryFromName(`${item.productName} ${item.description}`);
}

export function vtexToOffer(item: VtexOffer, index: number): Offer {
  const productName =
    cleanStaticProductName(item.productName) ||
    cleanStaticProductName(item.description) ||
    'Produto em oferta';

  return {
    id: Number.parseInt(item.productId.slice(0, 12), 16) || index + 1,
    price: String(item.price),
    imageUrl: item.imageUrl ?? undefined,
    productUrl: item.sourceUrl,
    sourceId: item.productId,
    createdAt: item.validFrom ?? new Date().toISOString(),
    expiresAt: item.validUntil ?? undefined,
    product: {
      name: productName,
      category: inferCategory(item)
    },
    supermarket: {
      name: item.supermarketName,
      city: canonicalCity(item.city ?? 'Santa Catarina'),
      state: 'SC'
    }
  };
}

export function applyStaticFilters(offers: Offer[], filters: OfferFilters) {
  const search = normalizeText(filters.search ?? '');

  return offers.filter((offer) => {
    if (
      filters.city &&
      normalizeText(offer.supermarket.city) !== normalizeText(filters.city) &&
      !(
        offer.supermarket.name === 'Angeloni' &&
        isAngeloniAvailableInCity(filters.city)
      )
    ) {
      return false;
    }
    if (filters.supermarket && offer.supermarket.name !== filters.supermarket) return false;
    if (filters.category && offer.product.category !== filters.category) return false;
    if (search && !normalizeText(offer.product.name).includes(search)) return false;
    return true;
  });
}

function offerKey(offer: Offer) {
  return [
    offer.supermarket.name,
    offer.supermarket.city,
    normalizeText(offer.product.name),
    Number(offer.price).toFixed(2)
  ].join('|');
}

export function mergeOffers(apiOffers: Offer[], staticOffers: Offer[]) {
  const apiKeys = new Set<string>();
  const merged = [...apiOffers];

  for (const offer of apiOffers) {
    apiKeys.add(offerKey(offer));
  }

  for (const offer of staticOffers) {
    if (!apiKeys.has(offerKey(offer))) {
      merged.push(offer);
    }
  }

  return merged;
}

export async function fetchStaticOfferFeed(filters: OfferFilters = {}): Promise<StaticOfferFeed> {
  const response = await fetch('/data/offers-vtex.json', {
    cache: 'no-store'
  });

  if (!response.ok) {
    return {
      generatedAt: null,
      offers: []
    };
  }

  const data = (await response.json()) as VtexOffersFile;
  const offers = (data.items ?? [])
    .filter((item) => item.available && item.status !== 'expired')
    .map(vtexToOffer);

  const filteredOffers = applyStaticFilters(offers, filters).map((offer) =>
    filters.city &&
    offer.supermarket.name === 'Angeloni' &&
    isAngeloniAvailableInCity(filters.city)
      ? {
          ...offer,
          supermarket: {
            ...offer.supermarket,
            city: filters.city
          }
        }
      : offer
  );

  return {
    generatedAt: data.generatedAt ?? null,
    offers: filteredOffers
  };
}

const API_MEMO_MS = 5 * 60_000;
export const API_PAGE_SIZE = 2000;
const API_MAX_PAGES = 25;

export type ApiOffersPage = { offers?: Offer[]; hasMore?: boolean };

/**
 * A API entrega as ofertas em páginas; pede uma de cada vez até "hasMore" vir falso.
 * Uma API antiga (sem paginação) responde tudo de uma vez, sem "hasMore", e o laço para na primeira.
 */
export async function fetchAllApiPages(getPage: (page: number) => Promise<ApiOffersPage>): Promise<Offer[]> {
  const offers: Offer[] = [];
  for (let page = 1; page <= API_MAX_PAGES; page += 1) {
    const body = await getPage(page);
    offers.push(...(body.offers ?? []));
    if (!body.hasMore) break;
  }
  return offers;
}

let allApiOffersMemo: { at: number; promise: Promise<Offer[]> } | null = null;

/**
 * Categorias da API em que pode estar uma categoria do site.
 * Bebidas, Limpeza e Higiene têm categoria própria na API; as seções de alimentos
 * e "Outros" saem de ALIMENTOS e OUTROS, separadas pelo nome do produto.
 */
function apiCategoriesFor(category: string) {
  const own = Object.entries(API_CATEGORY_LABELS).find(([, label]) => label === category)?.[0];
  return own ? [own] : ['ALIMENTOS', 'OUTROS'];
}

/**
 * Ofertas da API já com a categoria no formato do site.
 * A categoria vai para a API traduzida (BEBIDAS, ALIMENTOS...), porque a API devolve no máximo
 * 5.000 ofertas e precisa filtrar antes desse limite; depois da conversão, filtra-se de novo
 * pela categoria do site.
 * A lista completa (sem filtros) fica guardada por alguns minutos,
 * porque também serve para montar a lista de categorias.
 */
async function fetchApiOffers(filters: OfferFilters): Promise<Offer[]> {
  if (filters.category) {
    const { category, ...rest } = filters;
    const lists = await Promise.all(
      apiCategoriesFor(category).map((apiCategory) => requestApiOffers(rest, apiCategory))
    );
    return lists.flat().filter((offer) => offer.product.category === category);
  }

  return requestApiOffers(filters);
}

function requestApiOffers(
  filters: Pick<OfferFilters, 'city' | 'supermarket' | 'search'>,
  apiCategory?: string
): Promise<Offer[]> {
  const unfiltered = !filters.city && !filters.supermarket && !filters.search && !apiCategory;

  if (unfiltered && allApiOffersMemo && Date.now() - allApiOffersMemo.at < API_MEMO_MS) {
    return allApiOffersMemo.promise;
  }

  const params = {
    city: filters.city || undefined,
    supermarket: filters.supermarket || undefined,
    category: apiCategory,
    search: filters.search || undefined
  };
  const promise = fetchAllApiPages(async (page) => {
    const response = await api.get('/offers', { params: { ...params, page, pageSize: API_PAGE_SIZE } });
    return response.data as ApiOffersPage;
  }).then((offers) => offers.map(normalizeApiOffer));

  if (unfiltered) {
    allApiOffersMemo = { at: Date.now(), promise };
    promise.catch(() => {
      allApiOffersMemo = null;
    });
  }

  return promise;
}

export async function fetchOffers(filters: OfferFilters = {}) {
  const staticFeed = await fetchStaticOfferFeed(filters);

  try {
    const apiOffers = await fetchApiOffers(filters);
    const offers = mergeOffers(apiOffers, staticFeed.offers);

    return {
      source: staticFeed.offers.length > 0 ? ('mixed' as const) : ('api' as const),
      generatedAt: staticFeed.generatedAt,
      offers
    };
  } catch {
    // The static JSON is the public fallback for deploys without the backend API.
  }

  return {
    source: 'static' as const,
    generatedAt: staticFeed.generatedAt,
    offers: staticFeed.offers
  };
}

export async function fetchStaticRegions(): Promise<Region[]> {
  const { offers } = await fetchStaticOfferFeed();
  const regions = new Map<string, Region>();

  for (const offer of offers) {
    regions.set(`${offer.supermarket.city}-${offer.supermarket.state}`, {
      city: offer.supermarket.city,
      state: offer.supermarket.state
    });
  }

  return Array.from(regions.values());
}

export async function fetchStaticSupermarkets(city?: string): Promise<SupermarketOption[]> {
  const { offers } = await fetchStaticOfferFeed({ city });
  const markets = new Map<string, SupermarketOption>();

  for (const offer of offers) {
    markets.set(normalizeText(offer.supermarket.name), {
      id: markets.size + 1,
      name: offer.supermarket.name,
      city: offer.supermarket.city,
      state: offer.supermarket.state
    });
  }

  return Array.from(markets.values());
}

export async function fetchStaticCategories() {
  const { offers } = await fetchStaticOfferFeed();
  return Array.from(new Set(offers.map((offer) => offer.product.category))).sort();
}

export async function fetchRegions(): Promise<Region[]> {
  const staticRegions = await fetchStaticRegions();

  try {
    const response = await api.get('/regions');
    const data = response.data;
    const apiRegions: Region[] = Array.isArray(data)
      ? data
      : Object.entries(data ?? {}).flatMap(([state, cities]) =>
          Array.isArray(cities)
            ? cities.map((city) => ({
                city: String(city),
                state: String(state)
              }))
            : []
        );

    return uniqueRegions([...apiRegions, ...staticRegions]);
  } catch {
    return staticRegions;
  }
}

export async function fetchSupermarkets(city?: string): Promise<SupermarketOption[]> {
  const staticMarkets = await fetchStaticSupermarkets(city);

  try {
    const response = await api.get('/supermarkets', {
      params: {
        city: city || undefined
      }
    });
    const apiMarkets = (response.data ?? []) as SupermarketOption[];
    const merged = mergeByKey([...apiMarkets, ...staticMarkets], (market) => normalizeText(market.name));

    return merged.map((market, index) => ({
      ...market,
      id: market.id ?? index + 1
    }));
  } catch {
    return staticMarkets;
  }
}

export async function fetchCategories() {
  const staticCategories = await fetchStaticCategories();

  try {
    const apiOffers = await fetchApiOffers({});
    return Array.from(new Set([...apiOffers.map((offer) => offer.product.category), ...staticCategories])).sort(
      (a, b) => a.localeCompare(b, 'pt-BR')
    );
  } catch {
    return staticCategories;
  }
}

function mergeByKey<T>(items: T[], getKey: (item: T) => string) {
  const merged = new Map<string, T>();

  for (const item of items) {
    merged.set(getKey(item), item);
  }

  return Array.from(merged.values());
}
