import type { NormalizedOfferInput } from '../types/offers.js';

type ScraperResult = {
  supermarket: string;
  offers: NormalizedOfferInput[];
  error?: unknown;
};

// Termos que o robô pesquisa nos mercados VTEX (Bistek, Angeloni, Giassi, Cooper, Atacadão).
// O Koch saiu da coleta em 30/12/2026: a busca da loja online recusa o robô (HTTP 403).
// Não religar sem autorização deles.
const VTEX_SEARCH_TERMS = [
  'arroz',
  'feijao',
  'leite',
  'cafe',
  'detergente',
  'sabao',
  'amaciante',
  'papel',
  'cerveja',
  'refrigerante',
  'frango',
  'carne',
  'chocolate',
  'bombom',
  'biscoito',
  'bolacha',
  'acucar',
  'oleo',
  'azeite',
  'margarina',
  'manteiga',
  'queijo',
  'presunto',
  'iogurte',
  'requeijao',
  'macarrao',
  'molho de tomate',
  'farinha',
  'achocolatado',
  'ovos',
  'pao',
  'leite condensado',
  'creme de leite',
  'atum',
  'sardinha',
  'maionese',
  'linguica',
  'salsicha',
  'suco',
  'agua mineral',
  'vinho',
  'sabonete',
  'shampoo',
  'creme dental',
  'desodorante',
  'papel higienico',
  'fralda',
  'agua sanitaria',
  'desinfetante'
];
const VTEX_RESULTS_PER_TERM = 21;

// Loja de um mercado VTEX com preço próprio (consultado na simulação de carrinho).
export type VtexRegionalStore = {
  city: string;
  seller: string;
  postalCode: string;
};

export type VtexMarketConfig = {
  name: string;
  city: string;
  state: string;
  baseUrl: string;
  source: string;
  // Quando o preço muda por loja (Atacadão), o catálogo traz só o preço nacional;
  // o preço de cada loja vem da simulação de carrinho, e a oferta sai com a cidade dela.
  regionalStores?: VtexRegionalStore[];
  // Quantos produtos pedir por termo (máximo da VTEX: 50). Útil quando parte vem sem estoque na loja.
  resultsPerTerm?: number;
};

export const VTEX_MARKETS: VtexMarketConfig[] = [
  {
    name: 'Bistek',
    city: 'Criciúma',
    state: 'SC',
    baseUrl: 'https://www.bistek.com.br',
    source: 'bistek-vtex-api'
  },
  {
    name: 'Angeloni',
    city: 'Criciúma',
    state: 'SC',
    baseUrl: 'https://www.angeloni.com.br/super',
    source: 'angeloni-vtex-api'
  },
  {
    name: 'Giassi',
    city: 'Criciúma',
    state: 'SC',
    baseUrl: 'https://www.giassi.com.br',
    source: 'giassi-vtex-api'
  },
  {
    name: 'Cooper',
    city: 'Blumenau',
    state: 'SC',
    baseUrl: 'https://www.minhacooper.com.br',
    source: 'cooper-vtex-api'
  },
  {
    name: 'Atacadão',
    city: 'Florianópolis',
    state: 'SC',
    baseUrl: 'https://www.atacadao.com.br',
    source: 'atacadao-vtex-api',
    // A maioria dos produtos do catálogo nacional não tem estoque nas lojas de SC.
    resultsPerTerm: 50,
    // Lojas de SC que vendem pelo site (consulta de região por CEP no próprio Atacadão).
    regionalStores: [
      { city: 'Florianópolis', seller: 'atacadaobr290', postalCode: '88010000' },
      { city: 'Itajaí', seller: 'atacadaobr168', postalCode: '88301000' }
    ]
  }
];

const ONE_DAY_MS = 1000 * 60 * 60 * 24;

export function detectCategory(name: string): NormalizedOfferInput['category'] {
  const text = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const has = (...words: string[]) => words.some((word) => text.includes(word));
  // Palavras curtas comparadas como palavra inteira, para "cafe" não pegar "cafeteira" nem "pao" pegar "japao".
  const hasWord = (...words: string[]) => words.some((word) => new RegExp(`\\b${word}\\b`).test(text));

  // Higiene e limpeza vêm antes para "sabonete de leite" não virar alimento.
  if (
    has(
      'shampoo',
      'condicionador',
      'sabonete',
      'creme dental',
      'escova dental',
      'desodorante',
      'papel higienico',
      'fralda',
      'absorvente'
    )
  ) {
    return 'HIGIENE';
  }

  if (has('detergente', 'sabao', 'amaciante', 'agua sanitaria', 'desinfetante', 'alvejante')) {
    return 'LIMPEZA';
  }

  if (has('refrigerante', 'suco', 'cerveja', 'agua mineral', 'vinho')) {
    return 'BEBIDAS';
  }

  if (
    has(
      'arroz',
      'feijao',
      'macarrao',
      'oleo',
      'azeite',
      'acucar',
      'farinha',
      'chocolate',
      'bombom',
      'biscoito',
      'bolacha',
      'margarina',
      'manteiga',
      'queijo',
      'presunto',
      'iogurte',
      'requeijao',
      'molho de tomate',
      'achocolatado',
      'ovos',
      'leite condensado',
      'creme de leite',
      'atum',
      'sardinha',
      'maionese',
      'linguica',
      'salsicha'
    ) ||
    // Termos de busca do robô (pao, cafe, leite, frango, carne, ovos) que antes caíam em OUTROS.
    hasWord('pao', 'paes', 'cafe', 'leite', 'frango', 'carne', 'carnes', 'ovo')
  ) {
    return 'ALIMENTOS';
  }

  return 'OUTROS';
}

function offerExpiresAt() {
  return new Date(Date.now() + ONE_DAY_MS);
}

function offerDedupeKey(offer: NormalizedOfferInput) {
  return [
    offer.supermarket.name,
    offer.supermarket.city,
    offer.productName,
    offer.price.toFixed(2)
  ].join('|');
}

function dedupeOffers(offers: NormalizedOfferInput[]) {
  const uniqueMap = new Map<string, NormalizedOfferInput>();

  for (const offer of offers) {
    if (offer.price <= 0) continue;

    const key = offerDedupeKey(offer);

    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, offer);
    }
  }

  return Array.from(uniqueMap.values());
}

type VtexTermOptions = {
  limit?: number;
  timeoutMs?: number;
  // Falha se o preço de alguma loja regional não vier. A busca na hora usa isso para
  // não guardar em cache um resultado sem uma das cidades; o robô aceita o parcial.
  requireAllStores?: boolean;
};

type VtexOfferBase = Omit<NormalizedOfferInput, 'supermarket'> & { skuId: string | null };

// Link da loja online: o Atacadão devolve links em secure.atacadao.com.br, que pedem login.
function vtexProductUrl(config: VtexMarketConfig, link: unknown) {
  if (typeof link !== 'string' || !link) return null;

  try {
    const url = new URL(link);
    const base = new URL(config.baseUrl);
    if (url.hostname !== base.hostname && url.hostname.endsWith(base.hostname.replace(/^www\./, ''))) {
      url.hostname = base.hostname;
    }
    return url.toString();
  } catch {
    return link;
  }
}

async function searchVtexCatalog(
  config: VtexMarketConfig,
  term: string,
  limit: number,
  signal?: AbortSignal
): Promise<VtexOfferBase[]> {
  const response = await fetch(
    `${config.baseUrl}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(term)}&_from=0&_to=${limit - 1}`,
    signal ? { signal } : undefined
  );

  if (!response.ok) {
    throw new Error(`${config.name} search request failed: ${response.status}`);
  }

  const products = await response.json();

  if (!Array.isArray(products)) {
    return [];
  }

  return products
    .map((product: any) => {
      const item = product.items?.[0];
      const seller = item?.sellers?.[0];
      const commercial = seller?.commertialOffer;

      if (!commercial?.Price || commercial.Price <= 0) return null;

      return {
        skuId: item?.itemId ? String(item.itemId) : null,
        productName: product.productName,
        category: detectCategory(product.productName),
        price: commercial.Price,
        imageUrl: item?.images?.[0]?.imageUrl || null,
        productUrl: vtexProductUrl(config, product.link),
        expiresAt: offerExpiresAt(),
        source: config.source
      };
    })
    .filter(Boolean) as VtexOfferBase[];
}

// Preço de cada item numa loja específica, pela simulação de carrinho da VTEX (sem login).
// Itens sem estoque nessa loja ficam de fora.
async function simulateVtexStorePrices(
  config: VtexMarketConfig,
  store: VtexRegionalStore,
  skuIds: string[],
  signal?: AbortSignal
): Promise<Map<string, number>> {
  const response = await fetch(`${config.baseUrl}/api/checkout/pub/orderForms/simulation`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      items: skuIds.map((id) => ({ id, quantity: 1, seller: store.seller })),
      postalCode: store.postalCode,
      country: 'BRA'
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(`${config.name} simulation failed for ${store.city}: ${response.status}`);
  }

  const payload = (await response.json()) as {
    items?: { id?: string; seller?: string; sellingPrice?: number; price?: number; availability?: string }[];
  };
  const prices = new Map<string, number>();

  for (const item of payload.items ?? []) {
    const cents = item.sellingPrice ?? item.price;
    if (!item.id || item.seller !== store.seller || item.availability !== 'available' || !cents || cents <= 0) {
      continue;
    }
    prices.set(item.id, cents / 100);
  }

  return prices;
}

// Pesquisa um termo no catálogo público VTEX de um mercado.
// Usado pelo robô (lista fixa) e pela busca na hora (termo digitado no site).
export async function fetchVtexTerm(
  config: VtexMarketConfig,
  term: string,
  options: VtexTermOptions = {}
): Promise<NormalizedOfferInput[]> {
  const limit = Math.max(options.limit ?? VTEX_RESULTS_PER_TERM, config.resultsPerTerm ?? 0);
  const signal = options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined;
  const base = await searchVtexCatalog(config, term, limit, signal);
  const strip = ({ skuId: _skuId, ...offer }: VtexOfferBase) => offer;

  if (!config.regionalStores?.length) {
    return base.map((offer) => ({
      ...strip(offer),
      supermarket: { name: config.name, city: config.city, state: config.state }
    }));
  }

  const skuIds = Array.from(new Set(base.map((offer) => offer.skuId).filter(Boolean) as string[]));
  if (skuIds.length === 0) return [];

  const offers: NormalizedOfferInput[] = [];
  const results = await Promise.allSettled(
    config.regionalStores.map((store) => simulateVtexStorePrices(config, store, skuIds, signal))
  );

  for (const [index, result] of results.entries()) {
    const store = config.regionalStores[index];

    if (result.status === 'rejected') {
      if (options.requireAllStores) throw result.reason;
      console.warn(`${config.name}: preços de ${store.city} indisponíveis para "${term}".`, result.reason);
      continue;
    }

    for (const offer of base) {
      const price = offer.skuId ? result.value.get(offer.skuId) : undefined;
      if (!price) continue;

      offers.push({
        ...strip(offer),
        price,
        supermarket: { name: config.name, city: store.city, state: config.state }
      });
    }
  }

  return offers;
}

async function scrapeVtexMarket(config: VtexMarketConfig): Promise<NormalizedOfferInput[]> {
  console.log(`Buscando ofertas ${config.name} via API VTEX...`);

  const allOffers: NormalizedOfferInput[] = [];

  for (const term of VTEX_SEARCH_TERMS) {
    try {
      allOffers.push(...(await fetchVtexTerm(config, term)));
    } catch (error) {
      console.error(`${config.name} erro no termo ${term}`, error);
    }
  }

  return dedupeOffers(allOffers);
}

function vtexMarket(name: string) {
  const config = VTEX_MARKETS.find((market) => market.name === name);

  if (!config) {
    throw new Error(`Mercado VTEX não configurado: ${name}`);
  }

  return config;
}

async function scrapeBistekApi(): Promise<NormalizedOfferInput[]> {
  return scrapeVtexMarket(vtexMarket('Bistek'));
}

async function scrapeAngeloniApi(): Promise<NormalizedOfferInput[]> {
  return scrapeVtexMarket(vtexMarket('Angeloni'));
}

async function scrapeGiassiApi(): Promise<NormalizedOfferInput[]> {
  return scrapeVtexMarket(vtexMarket('Giassi'));
}

async function scrapeCooperApi(): Promise<NormalizedOfferInput[]> {
  return scrapeVtexMarket(vtexMarket('Cooper'));
}

async function scrapeAtacadaoApi(): Promise<NormalizedOfferInput[]> {
  return scrapeVtexMarket(vtexMarket('Atacadão'));
}

export async function scrapeSupermarketOffers(): Promise<NormalizedOfferInput[]> {
  const results: ScraperResult[] = [];
  const scrapers = [
    {
      name: 'Bistek',
      fn: scrapeBistekApi
    },
    {
      name: 'Angeloni',
      fn: scrapeAngeloniApi
    },
    {
      name: 'Giassi',
      fn: scrapeGiassiApi
    },
    {
      name: 'Cooper',
      fn: scrapeCooperApi
    },
    {
      name: 'Atacadão',
      fn: scrapeAtacadaoApi
    }
  ];

  for (const scraper of scrapers) {
    try {
      console.log(`Iniciando scraper ${scraper.name}`);

      const offers = await scraper.fn();

      console.log(`${scraper.name}: ${offers.length} ofertas encontradas`);

      results.push({
        supermarket: scraper.name,
        offers
      });
    } catch (error) {
      console.error(`Falha no scraper ${scraper.name}`, error);

      results.push({
        supermarket: scraper.name,
        offers: [],
        error
      });
    }
  }

  const allOffers = dedupeOffers(results.flatMap((result) => result.offers));

  console.log(`TOTAL FINAL: ${allOffers.length} ofertas`);

  return allOffers;
}
