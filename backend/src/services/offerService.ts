import { Prisma } from '@prisma/client';

import { prisma } from '../lib/prisma.js';
import { redis } from '../lib/redis.js';
import {
  ANGELONI_COVERAGE_CITIES,
  canonicalCity,
  citySpellings,
  normalizeCity,
  uniqueCities
} from './cities.js';
import { searchMarketsLive, searchWords } from './liveSearchService.js';
import { inferCategory, normalizeName } from './normalizer.js';
import type { NormalizedOfferInput, OfferFilters, OfferPage } from '../types/offers.js';

const CACHE_TTL_SECONDS = 60 * 5;

function isAngeloniCoverageCity(city?: string) {
  if (!city) return false;
  const normalizedCity = normalizeCity(city);
  return ANGELONI_COVERAGE_CITIES.some(
    (coverageCity) => normalizeCity(coverageCity) === normalizedCity
  );
}

function cacheKey(filters: OfferFilters, page: OfferPage) {
  return `offers:${JSON.stringify(filters)}:${page.page}:${page.pageSize}`;
}

export const DEFAULT_OFFER_PAGE: OfferPage = { page: 1, pageSize: 5000 };

async function clearOffersCache() {
  if (redis?.isOpen) {
    const keys = await redis.keys('offers:*');

    if (keys.length > 0) {
      await redis.del(keys);
    }
  }
}

export async function listRegions() {
  const rows = await prisma.supermarket.findMany({
    // Só cidades com oferta válida, como em listSupermarkets, para o filtro não abrir vazio.
    where: { offers: { some: { expiresAt: { gte: new Date() } } } },
    distinct: ['state', 'city'],
    select: { state: true, city: true },
    orderBy: [{ state: 'asc' }, { city: 'asc' }]
  });

  const regions = rows.reduce<Record<string, string[]>>((acc, row) => {
    if (!acc[row.state]) acc[row.state] = [];
    acc[row.state].push(row.city);
    return acc;
  }, {});

  regions.SC = [...(regions.SC ?? []), ...ANGELONI_COVERAGE_CITIES];

  for (const state of Object.keys(regions)) {
    regions[state] = uniqueCities(regions[state]);
  }

  return regions;
}

export async function listSupermarkets(city?: string) {
  const cityWhere: Prisma.SupermarketWhereInput = city
    ? isAngeloniCoverageCity(city)
      ? { OR: [{ city: { in: citySpellings(city) } }, { name: 'Angeloni' }] }
      : { city: { in: citySpellings(city) } }
    : {};

  const supermarkets = await prisma.supermarket.findMany({
    // Só mercados com oferta válida, para o filtro não listar um mercado que abriria vazio.
    where: { ...cityWhere, offers: { some: { expiresAt: { gte: new Date() } } } },
    orderBy: [{ state: 'asc' }, { city: 'asc' }, { name: 'asc' }]
  });

  const localizedSupermarkets = supermarkets.map((supermarket) =>
    city && supermarket.name === 'Angeloni'
      ? {
          ...supermarket,
          city
        }
      : supermarket
  );

  return Array.from(
    new Map(localizedSupermarkets.map((supermarket) => [supermarket.name, supermarket])).values()
  );
}

export type OfferListResult = {
  offers: OfferWithRelations[];
  hasMore: boolean;
};

export async function listOffers(
  filters: OfferFilters,
  page: OfferPage = DEFAULT_OFFER_PAGE
): Promise<OfferListResult> {
  const key = cacheKey(filters, page);

  if (redis?.isOpen) {
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached);
  }

  // Cada palavra do termo precisa aparecer no nome, em qualquer ordem:
  // "sonho valsa" também encontra "Bombom Sonho de Valsa".
  const productWhere: Prisma.ProductWhereInput = {
    category: filters.category,
    AND: filters.search
      ? searchWords(filters.search).map((word) => ({
          normalized: {
            contains: word
          }
        }))
      : undefined
  };

  const supermarketWhere: Prisma.SupermarketWhereInput = {};

  if (filters.supermarket) {
    supermarketWhere.name = filters.supermarket;
  }

  const citySupermarketWhere: Prisma.SupermarketWhereInput | undefined = filters.city
    ? isAngeloniCoverageCity(filters.city)
      ? {
          OR: [{ city: { in: citySpellings(filters.city) } }, { name: 'Angeloni' }],
          ...(filters.supermarket ? { name: filters.supermarket } : {})
        }
      : {
          city: { in: citySpellings(filters.city) },
          ...(filters.supermarket ? { name: filters.supermarket } : {})
        }
    : filters.supermarket
      ? supermarketWhere
      : undefined;

  const where: Prisma.OfferWhereInput = {
  expiresAt: {
    gte: new Date()
  },
  supermarket: citySupermarketWhere,
  product: productWhere
};

  const offers = await prisma.offer.findMany({
    where,
    include: {
      product: true,
      supermarket: true
    },
    // O id no fim deixa a ordem estável, para uma oferta não pular nem repetir entre páginas.
    orderBy: [{ price: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    skip: (page.page - 1) * page.pageSize,
    // Um a mais só para saber se existe a próxima página.
    take: page.pageSize + 1
  });

  const hasMore = offers.length > page.pageSize;
  const pageOffers = hasMore ? offers.slice(0, page.pageSize) : offers;

  const localizedOffers = pageOffers.map((offer) =>
    filters.city && offer.supermarket.name === 'Angeloni'
      ? {
          ...offer,
          supermarket: {
            ...offer.supermarket,
            city: filters.city
          }
        }
      : { ...offer, supermarket: { ...offer.supermarket, city: canonicalCity(offer.supermarket.city) } }
  );

  // A busca na hora entra só na primeira página.
  const liveOffers = filters.search && page.page === 1 ? await findLiveOffers(filters, localizedOffers) : [];
  const result: OfferListResult = { offers: [...localizedOffers, ...liveOffers], hasMore };

  if (redis?.isOpen) {
    await redis.setEx(key, CACHE_TTL_SECONDS, JSON.stringify(result));
  }

  return result;
}

type OfferWithRelations = Prisma.OfferGetPayload<{
  include: { product: true; supermarket: true };
}>;

function liveOfferId(key: string) {
  let hash = 0;

  for (const char of key) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  // Negativo para nunca colidir com os ids do banco.
  return -Math.abs(hash || 1);
}

function liveOfferMatchesFilters(offer: NormalizedOfferInput, filters: OfferFilters) {
  if (filters.supermarket && offer.supermarket.name !== filters.supermarket) return false;
  if (filters.category && offer.category !== filters.category) return false;

  if (filters.city) {
    const sameCity = normalizeCity(offer.supermarket.city) === normalizeCity(filters.city);
    const angeloniCovers =
      offer.supermarket.name === 'Angeloni' && isAngeloniCoverageCity(filters.city);

    if (!sameCity && !angeloniCovers) return false;
  }

  return true;
}

// Produtos achados na hora nos sites dos mercados, no mesmo formato das ofertas do banco.
// Os que já existem no banco (mesmo mercado, cidade e nome) ficam de fora.
async function findLiveOffers(
  filters: OfferFilters,
  dbOffers: OfferWithRelations[]
): Promise<OfferWithRelations[]> {
  let found: NormalizedOfferInput[] = [];

  try {
    found = await searchMarketsLive(filters.search ?? '');
  } catch (error) {
    console.warn('Busca na hora indisponível; seguindo só com o banco.', error);
    return [];
  }

  // A cidade entra na chave: o Atacadão tem preço próprio em Florianópolis e em Itajaí.
  const seen = new Set(
    dbOffers.map(
      (offer) => `${offer.supermarket.name}|${normalizeCity(offer.supermarket.city)}|${offer.product.normalized}`
    )
  );
  const now = new Date();
  const liveOffers: OfferWithRelations[] = [];

  for (const offer of found) {
    if (!liveOfferMatchesFilters(offer, filters)) continue;

    const normalized = normalizeName(offer.productName);
    const city =
      filters.city && offer.supermarket.name === 'Angeloni' ? filters.city : offer.supermarket.city;
    const key = `${offer.supermarket.name}|${normalizeCity(city)}|${normalized}`;

    if (seen.has(key)) continue;
    seen.add(key);

    const id = liveOfferId(key);

    liveOffers.push({
      id,
      productId: id,
      supermarketId: 0,
      price: new Prisma.Decimal(offer.price.toFixed(2)),
      imageUrl: offer.imageUrl ?? null,
      productUrl: offer.productUrl ?? null,
      source: offer.source ?? null,
      expiresAt: offer.expiresAt ?? null,
      createdAt: now,
      updatedAt: now,
      product: {
        id,
        name: offer.productName,
        normalized,
        category: offer.category,
        createdAt: now,
        updatedAt: now
      },
      supermarket: {
        id: 0,
        name: offer.supermarket.name,
        city,
        state: offer.supermarket.state,
        createdAt: now,
        updatedAt: now
      }
    });
  }

  return liveOffers;
}

export async function compareProduct(name: string) {
  const normalized = normalizeName(name);

  return prisma.offer.findMany({
    where: {
      product: {
        normalized: {
          contains: normalized
        }
      },
      expiresAt: {
        gte: new Date()
      }
    },
    include: {
      product: true,
      supermarket: true
    },
    orderBy: [{ price: 'asc' }, { createdAt: 'desc' }],
    take: 50
  });
}

export async function upsertOffers(inputs: NormalizedOfferInput[]) {
  // Com a lista de termos maior o robô grava bem mais ofertas;
  // guardar os mercados já vistos e pular atualizações iguais deixa cada oferta mais rápida.
  const supermarketCache = new Map<string, { id: number }>();

  for (const input of inputs) {
    const city = canonicalCity(input.supermarket.city);
    const normalized = normalizeName(input.productName);
    const category = input.category ?? inferCategory(input.productName);
    const supermarketKey = [
      input.supermarket.name,
      city,
      input.supermarket.state
    ].join('|');

    const supermarket =
      supermarketCache.get(supermarketKey) ??
      (await prisma.supermarket.findFirst({
        where: {
          name: input.supermarket.name,
          city,
          state: input.supermarket.state
        }
      })) ??
      (await prisma.supermarket.create({
        data: {
          name: input.supermarket.name,
          city,
          state: input.supermarket.state
        }
      }));

    supermarketCache.set(supermarketKey, supermarket);

    const existingProduct = await prisma.product.findFirst({
      where: {
      normalized
             }
    });

    const product = existingProduct
      ? existingProduct.name === input.productName && existingProduct.category === category
        ? existingProduct
        : await prisma.product.update({
        where: {
        id: existingProduct.id
        },
        data: {
        name: input.productName,
        category
        }
      })
      : await prisma.product.create({
      data: {
        name: input.productName,
        normalized,
        category
      }
    });

   const existingOffer = await prisma.offer.findFirst({
  where: {
    productId: product.id,
    supermarketId: supermarket.id,
    source: input.source
  }
});

if (existingOffer) {
  await prisma.offer.update({
    where: {
      id: existingOffer.id
    },
    data: {
      price: input.price,
      imageUrl: input.imageUrl,
      productUrl: input.productUrl,
      expiresAt: input.expiresAt,
      updatedAt: new Date()
    }
  });
} else {
  await prisma.offer.create({
    data: {
      productId: product.id,
      supermarketId: supermarket.id,
      price: input.price,
      imageUrl: input.imageUrl,
      productUrl: input.productUrl,
      source: input.source,
      expiresAt: input.expiresAt
    }
  });
}
  }

  await clearOffersCache();
}

export async function removeExpiredOffers() {
  await prisma.offer.deleteMany({
    where: {
      expiresAt: {
        lt: new Date()
      }
    }
  });

  await clearOffersCache();
}
