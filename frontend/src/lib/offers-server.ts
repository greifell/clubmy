import feed from '../../public/data/offers-vtex.json';
import {
  applyStaticFilters,
  isAngeloniAvailableInCity,
  normalizeText,
  vtexToOffer,
  type Offer,
  type VtexOffer,
  type VtexOffersFile
} from '@/lib/api';

const data = feed as unknown as VtexOffersFile;

export function slugify(value: string) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isExpired(item: VtexOffer) {
  if (!item.validUntil) return false;
  const end = new Date(`${item.validUntil.slice(0, 10)}T23:59:59-03:00`);
  return end.getTime() < Date.now();
}

function activeItems() {
  return (data.items ?? []).filter((item) => item.available && item.status !== 'expired' && !isExpired(item));
}

export function getGeneratedAt() {
  return data.generatedAt ?? null;
}

export function getActiveOffers(): Offer[] {
  return activeItems()
    .map(vtexToOffer)
    .sort((a, b) => Number(a.price) - Number(b.price));
}

/** Procura no feed (incluindo ofertas já vencidas) pelo productId, para a rota de redirecionamento. */
export function findOfferSource(productId: string) {
  return (data.items ?? []).find((item) => item.productId === productId) ?? null;
}

const ALL_CITIES_LABEL = 'Santa Catarina';

export function getCities() {
  const cities = new Map<string, string>();
  for (const item of data.items ?? []) {
    if (item.city && item.city !== ALL_CITIES_LABEL) cities.set(slugify(item.city), item.city);
  }
  return Array.from(cities, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function getSupermarkets() {
  const markets = new Map<string, string>();
  for (const item of data.items ?? []) markets.set(slugify(item.supermarketName), item.supermarketName);
  return Array.from(markets, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function getCategories() {
  const categories = new Map<string, string>();
  for (const offer of (data.items ?? []).map(vtexToOffer)) {
    categories.set(slugify(offer.product.category), offer.product.category);
  }
  return Array.from(categories, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function getOffersByCity(city: string) {
  return applyStaticFilters(getActiveOffers(), { city }).map((offer) =>
    offer.supermarket.name === 'Angeloni' && isAngeloniAvailableInCity(city)
      ? { ...offer, supermarket: { ...offer.supermarket, city } }
      : offer
  );
}

export function getOffersBySupermarket(supermarket: string) {
  return applyStaticFilters(getActiveOffers(), { supermarket });
}

export function getOffersByCategory(category: string) {
  return applyStaticFilters(getActiveOffers(), { category });
}
