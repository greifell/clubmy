import { redis } from '../lib/redis.js';
import { normalizeName } from './normalizer.js';
import { VTEX_MARKETS, fetchVtexTerm } from './scraperService.js';
import type { NormalizedOfferInput } from '../types/offers.js';

// Busca na hora: quando alguém pesquisa um produto no site, consulta os
// catálogos públicos do Bistek, Angeloni, Giassi, Cooper e Atacadão com o termo digitado.
// Os resultados não são gravados no banco; ficam só em cache por 30 minutos.

const LIVE_CACHE_TTL_SECONDS = 60 * 30;
const LIVE_TIMEOUT_MS = 5000;
const LIVE_RESULTS_PER_MARKET = 20;
const MIN_SEARCH_LENGTH = 3;
const MAX_SEARCH_LENGTH = 60;
const MEMORY_CACHE_MAX_ENTRIES = 200;

type CachedOffer = Omit<NormalizedOfferInput, 'expiresAt'> & { expiresAt?: string | Date };

const memoryCache = new Map<string, { expiresAt: number; offers: CachedOffer[] }>();

// Palavras de 3 letras ou mais do termo; "sonho de valsa" vira ["sonho", "valsa"].
export function searchWords(search: string) {
  const normalized = normalizeName(search);
  const words = normalized.split(' ').filter((word) => word.length >= MIN_SEARCH_LENGTH);

  if (words.length > 0) return words;

  return normalized ? [normalized] : [];
}

function liveCacheKey(term: string) {
  return `live-search:${term}`;
}

function rehydrate(offers: CachedOffer[]): NormalizedOfferInput[] {
  return offers.map((offer) => ({
    ...offer,
    expiresAt: offer.expiresAt ? new Date(offer.expiresAt) : undefined
  }));
}

async function readCache(term: string): Promise<NormalizedOfferInput[] | null> {
  const key = liveCacheKey(term);

  if (redis?.isOpen) {
    try {
      const cached = await redis.get(key);
      if (cached) return rehydrate(JSON.parse(cached) as CachedOffer[]);
    } catch (error) {
      console.warn('Busca na hora: falha ao ler cache do Redis.', error);
    }
  }

  const memory = memoryCache.get(key);

  if (memory && memory.expiresAt > Date.now()) {
    return rehydrate(memory.offers);
  }

  memoryCache.delete(key);
  return null;
}

async function writeCache(term: string, offers: NormalizedOfferInput[]) {
  const key = liveCacheKey(term);

  if (redis?.isOpen) {
    try {
      await redis.setEx(key, LIVE_CACHE_TTL_SECONDS, JSON.stringify(offers));
      return;
    } catch (error) {
      console.warn('Busca na hora: falha ao gravar cache do Redis.', error);
    }
  }

  if (memoryCache.size >= MEMORY_CACHE_MAX_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }

  memoryCache.set(key, {
    expiresAt: Date.now() + LIVE_CACHE_TTL_SECONDS * 1000,
    offers
  });
}

function matchesAllWords(productName: string, words: string[]) {
  const normalized = normalizeName(productName);
  return words.every((word) => normalized.includes(word));
}

// Retorna produtos dos mercados VTEX que contêm todas as palavras do termo.
// Nunca lança erro: se um mercado falhar ou demorar, segue com os outros.
export async function searchMarketsLive(search: string): Promise<NormalizedOfferInput[]> {
  const term = normalizeName(search);

  if (term.length < MIN_SEARCH_LENGTH || term.length > MAX_SEARCH_LENGTH) {
    return [];
  }

  const cached = await readCache(term);
  if (cached) return cached;

  const words = searchWords(term);
  const results = await Promise.allSettled(
    VTEX_MARKETS.map((market) =>
      fetchVtexTerm(market, term, {
        limit: LIVE_RESULTS_PER_MARKET,
        timeoutMs: LIVE_TIMEOUT_MS,
        requireAllStores: true
      })
    )
  );

  const offers: NormalizedOfferInput[] = [];
  let failures = 0;

  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      failures += 1;
      console.warn(`Busca na hora: ${VTEX_MARKETS[index].name} falhou para "${term}".`, result.reason);
      return;
    }

    for (const offer of result.value) {
      if (!matchesAllWords(offer.productName, words)) continue;

      offers.push({
        ...offer,
        source: offer.source?.replace(/-api$/, '-busca')
      });
    }
  });

  // Só guarda em cache quando todos os mercados responderam,
  // para não fixar por 30 minutos um resultado incompleto.
  if (failures === 0) {
    await writeCache(term, offers);
  }

  return offers;
}
