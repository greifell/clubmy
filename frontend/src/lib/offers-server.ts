import feed from '../../public/data/offers-vtex.json';
import {
  applyStaticFilters,
  inferCategoryFromName,
  isAngeloniAvailableInCity,
  mergeOffers,
  normalizeText,
  vtexToOffer,
  type Offer,
  type VtexOffer,
  type VtexOffersFile
} from '@/lib/api';

const data = feed as unknown as VtexOffersFile;
const REVALIDATE_SECONDS = 21600;
const ALL_CITIES_LABEL = 'Santa Catarina';

/** Categorias da API (enum do Prisma) no formato usado no site. ALIMENTOS e OUTROS são inferidas pelo nome. */
const API_CATEGORY_LABELS: Record<string, string> = {
  BEBIDAS: 'Bebidas',
  LIMPEZA: 'Limpeza',
  HIGIENE: 'Higiene e Beleza'
};

export function slugify(value: string) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isExpired(validUntil?: string | null) {
  if (!validUntil) return false;
  const end = new Date(`${validUntil.slice(0, 10)}T23:59:59-03:00`);
  return end.getTime() < Date.now();
}

function staticOffers(): Offer[] {
  return (data.items ?? [])
    .filter((item: VtexOffer) => item.available && item.status !== 'expired' && !isExpired(item.validUntil))
    .map(vtexToOffer);
}

function normalizeApiOffer(offer: Offer): Offer {
  const category = API_CATEGORY_LABELS[offer.product.category] ?? inferCategoryFromName(offer.product.name);
  return { ...offer, product: { ...offer.product, category } };
}

const API_TIMEOUT_MS = 60_000;
const API_MEMO_MS = 10 * 60_000;
let apiMemo: { at: number; promise: Promise<Offer[]> } | null = null;

async function fetchApiOffers(): Promise<Offer[]> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) return [];

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/offers`, {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(API_TIMEOUT_MS)
    });
    if (!response.ok) {
      console.warn(`[offers] API respondeu ${response.status}; usando só o JSON estático.`);
      return [];
    }
    const body = (await response.json()) as { offers?: Offer[] };
    return (body.offers ?? []).filter((offer) => !isExpired(offer.expiresAt)).map(normalizeApiOffer);
  } catch (error) {
    console.warn('[offers] Falha ao buscar a API; usando só o JSON estático.', error);
    return [];
  }
}

/**
 * Ofertas da API (Giassi, Bistek, Angeloni, Koch...). A resposta é grande e lenta, então a mesma
 * requisição é compartilhada por todas as páginas por 10 minutos (o build gera dezenas de páginas
 * em paralelo). Falha silenciosa: se a API cair, as páginas seguem com o JSON estático.
 */
function apiOffers(): Promise<Offer[]> {
  const now = Date.now();
  if (!apiMemo || now - apiMemo.at > API_MEMO_MS) {
    const promise = fetchApiOffers();
    apiMemo = { at: now, promise };
    // Não guarda falhas por 10 minutos: tenta de novo na próxima chamada.
    promise.then((offers) => {
      if (offers.length === 0 && apiMemo?.promise === promise) apiMemo = null;
    });
  }
  return apiMemo.promise;
}

export function getGeneratedAt() {
  return data.generatedAt ?? null;
}

/** Todas as ofertas válidas: API + feed estático, sem duplicatas, do menor para o maior preço. */
export async function getActiveOffers(): Promise<Offer[]> {
  return mergeOffers(await apiOffers(), staticOffers()).sort((a, b) => Number(a.price) - Number(b.price));
}

/** Procura no feed estático (incluindo ofertas já vencidas) pelo productId, para a rota /ir/[id]. */
export function findOfferSource(productId: string) {
  return (data.items ?? []).find((item) => item.productId === productId) ?? null;
}

function uniqueBySlug(names: string[]) {
  const map = new Map<string, string>();
  for (const name of names) if (name) map.set(slugify(name), name);
  return Array.from(map, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function getCities() {
  const offers = await getActiveOffers();
  return uniqueBySlug(offers.map((offer) => offer.supermarket.city).filter((city) => city !== ALL_CITIES_LABEL));
}

export async function getSupermarkets() {
  const offers = await getActiveOffers();
  return uniqueBySlug(offers.map((offer) => offer.supermarket.name));
}

export async function getCategories() {
  const offers = await getActiveOffers();
  return uniqueBySlug(offers.map((offer) => offer.product.category));
}

export async function getOffersByCity(city: string) {
  return applyStaticFilters(await getActiveOffers(), { city }).map((offer) =>
    offer.supermarket.name === 'Angeloni' && isAngeloniAvailableInCity(city)
      ? { ...offer, supermarket: { ...offer.supermarket, city } }
      : offer
  );
}

export async function getOffersBySupermarket(supermarket: string) {
  return applyStaticFilters(await getActiveOffers(), { supermarket });
}

export async function getOffersByCategory(category: string) {
  return applyStaticFilters(await getActiveOffers(), { category });
}
