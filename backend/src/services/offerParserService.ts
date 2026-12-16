import { createHash } from 'node:crypto';
import { z } from 'zod';

import type { ExtractedCatalogText, ParsedOffer, VtexOffer } from '../types/catalogOffers.js';

const pricePattern = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})(?:\s*(?:cada|un|kg|pct|cx|fardo|litro|l|ml|g))?/gi;
const packagePattern = /\b\d+(?:[,.]\d+)?\s?(?:kg|g|mg|l|lt|ml|un|und|pct|pacote|caixa|cx|fardo|rolo|rolos|leve\s*\d+|pague\s*\d+)\b/i;

const offerSchema = z.object({
  supermarketName: z.string().min(1),
  productDescription: z.string().min(2),
  price: z.number().positive()
});

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseBrazilianPrice(value: string) {
  return Number(value.replace(/\./g, '').replace(',', '.'));
}

function normalizeSpaces(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function inferBrand(description: string) {
  const words = description
    .replace(/\b(?:oferta|especial|super|preco|preço|un|kg|pct|caixa|fardo)\b/gi, '')
    .split(/\s+/)
    .filter((word) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç'-]{2,}$/.test(word));

  if (words.length <= 1) return null;
  return words.at(-1) ?? null;
}

function inferPackageSize(description: string) {
  return description.match(packagePattern)?.[0] ?? null;
}

function parseDateParts(day: string, month: string, year?: string) {
  const d = Number(day);
  const m = Number(month);
  if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) return null;

  const resolvedYear = Number(year ?? new Date().getFullYear());
  if (resolvedYear < 2020 || resolvedYear > 2100) return null;

  const date = new Date(Date.UTC(resolvedYear, m - 1, d, 12));
  return Number.isNaN(date.getTime()) ? null : toIsoDate(date);
}

function inferValidity(text: string) {
  const range = text.match(
    /(\d{1,2})(?:[\/.-](\d{1,2}))?(?:[\/.-](\d{2,4}))?\s*(?:a|até|ate|-|–|—)\s*(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?/i
  );
  if (range) {
    const endYear = normalizeYear(range[6] ?? range[3]);
    const startMonth = range[2] ?? range[5];
    const startYear = normalizeYear(range[3] ?? range[6]);

    return {
      start: parseDateParts(range[1], startMonth, startYear),
      end: parseDateParts(range[4], range[5], endYear)
    };
  }

  const until = text.match(/(?:validade|válido|valido|até|ate)\D{0,20}(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?/i);
  if (until) {
    return {
      start: null,
      end: parseDateParts(until[1], until[2], normalizeYear(until[3]))
    };
  }

  return { start: null, end: null };
}

function normalizeYear(year?: string) {
  if (!year) return undefined;
  return year.length === 2 ? `20${year}` : year;
}

function inferCity(text: string, fallback?: string) {
  const cities = ['Criciúma', 'Içara', 'Tubarão', 'Jaguaruna', 'Sangão', 'Gaivota', 'Araranguá'];
  const lower = text.toLowerCase();
  return cities.find((city) => lower.includes(city.toLowerCase())) ?? fallback ?? null;
}

function statusFromEndDate(endDate: string | null): ParsedOffer['status'] {
  if (!endDate) return 'active_uncertain';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(`${endDate}T23:59:59`);
  return end < today ? 'expired' : 'active';
}

function scoreOffer(description: string, sourceScore: number, validityEnd: string | null) {
  let score = 0.35 + sourceScore * 0.35;
  if (inferPackageSize(description)) score += 0.08;
  if (inferBrand(description)) score += 0.05;
  if (validityEnd) score += 0.1;
  if (description.length >= 8) score += 0.07;
  return Number(Math.min(0.98, score).toFixed(2));
}

function compactRawContext(lines: string[], centerIndex: number) {
  return lines.slice(Math.max(0, centerIndex - 2), centerIndex + 3).join('\n').slice(0, 700);
}

function cleanDescription(value: string) {
  return normalizeSpaces(
    value
      .replace(/\b\d+\s*por\b/gi, '')
      .replace(pricePattern, '')
      .replace(/\b(?:por|cada|oferta|a partir de|somente|apenas)\b/gi, '')
      .replace(/[|•*_]+/g, ' ')
      .replace(/^[^\p{L}\d]+/u, '')
      .replace(/\b\d{1,2}\b\s*$/g, '')
  );
}

const localFilePathPattern = /\b[A-Za-z]:[\\/]|\\{1,2}|\b(?:Meu Drive|Banco de Imagens|Clientes Winer|WINER)\b/i;
const imageFilePattern = /\.(?:png|jpe?g|webp|gif|bmp|tiff?)\b/i;

function pathBasename(value: string) {
  const normalized = value.replace(/\//g, '\\');
  const fileName = normalized.split('\\').filter(Boolean).at(-1) ?? '';

  return normalizeSpaces(
    fileName
      .replace(imageFilePattern, '')
      .replace(/[_-]+/g, ' ')
      .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')
  );
}

export function sanitizeProductDescription(value: string) {
  const cleaned = cleanDescription(value);

  if (localFilePathPattern.test(cleaned) || imageFilePattern.test(cleaned)) {
    return cleanDescription(pathBasename(cleaned));
  }

  return cleaned;
}

function isInvalidProductDescription(value: string) {
  const cleaned = normalizeSpaces(value);

  if (cleaned.length < 3) return true;
  if (!/\p{L}/u.test(cleaned)) return true;
  if (localFilePathPattern.test(cleaned) || imageFilePattern.test(cleaned)) return true;

  return false;
}

function hasPrice(value: string) {
  pricePattern.lastIndex = 0;
  return pricePattern.test(value);
}

function isPriceOnlyLine(value: string) {
  return /^(?:R\$)?\s*\d{1,3}(?:\.\d{3})*,\d{2}\s*(?:un|kg|g|ml|l)?$/i.test(value) || /^R\$$/i.test(value);
}

function isLikelyDescriptionLine(value: string) {
  const cleaned = sanitizeProductDescription(value);
  if (cleaned.length < 3) return false;
  if (isPriceOnlyLine(cleaned)) return false;
  if (/^\d+$/.test(cleaned)) return false;
  if (/^(validade|oferta|ofertas|encarte|domingo|segunda|terca|terça|quarta|quinta|sexta|sabado|sábado)\b/i.test(cleaned)) {
    return false;
  }
  return /\p{L}/u.test(cleaned);
}

function buildDescriptionCandidate(lines: string[], index: number, line: string) {
  const inlineDescription = sanitizeProductDescription(line);
  if (inlineDescription.length >= 4 && !isPriceOnlyLine(inlineDescription)) {
    return inlineDescription;
  }

  const previousDescriptions: string[] = [];

  for (let cursor = index - 1; cursor >= 0 && previousDescriptions.length < 4; cursor -= 1) {
    const candidate = lines[cursor];
    if (isPriceOnlyLine(candidate)) continue;
    if (hasPrice(candidate)) break;
    if (!isLikelyDescriptionLine(candidate)) continue;

    previousDescriptions.unshift(cleanDescription(candidate));
  }

  return sanitizeProductDescription(previousDescriptions.join(' '));
}

const pageMarkerPattern = /^--\s*\d+\s+of\s+\d+\s*--$/i;
const priceOnlyPattern = /^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*)\s*,\s*(\d{2})(?:\s*(?:un|und|kg|cada))?$/i;
const noiseLinePattern =
  /^(?:proibid[oa]|ofertas?\b|v[áa]lid|imagens ilustrativas|salvo erro|sujeito a|segunda a|ter[çc]a a|quarta a|quinta a|sexta a|s[áa]bado|domingo|beba com modera)/i;

function splitPages(text: string) {
  const pages: string[][] = [[]];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = normalizeSpaces(rawLine);
    if (!line) continue;
    if (pageMarkerPattern.test(line)) {
      pages.push([]);
      continue;
    }
    pages.at(-1)!.push(line);
  }

  return pages.filter((page) => page.length > 0);
}

function parsePriceOnlyLine(line: string) {
  const match = line.match(priceOnlyPattern);
  if (!match) return null;
  return Number(`${match[1].replace(/\./g, '')}.${match[2]}`);
}

function isNoiseLine(line: string) {
  return noiseLinePattern.test(line) || /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(line);
}

type PriceAnchor = { index: number; price: number };

/**
 * Encartes em PDF costumam vir em blocos "preço + descrição" (MM Rosso) ou
 * "descrição + preço". Descobre a ordem olhando o que vem depois do último preço
 * de cada página: se ainda há descrição, o preço vem primeiro.
 */
function detectPriceFirstLayout(pages: string[][]) {
  let priceFirstVotes = 0;
  let descriptionFirstVotes = 0;

  for (const lines of pages) {
    const priceIndexes = lines.flatMap((line, index) => (parsePriceOnlyLine(line) !== null ? [index] : []));
    if (priceIndexes.length < 2) continue;

    const afterLast = lines.slice(priceIndexes.at(-1)! + 1).filter((line) => !isNoiseLine(line));
    if (afterLast.some(isLikelyDescriptionLine)) priceFirstVotes += 1;
    else descriptionFirstVotes += 1;
  }

  return priceFirstVotes >= descriptionFirstVotes;
}

function collectDescription(lines: string[], from: number, to: number) {
  const parts = lines
    .slice(from, to)
    .filter((line) => !isNoiseLine(line) && isLikelyDescriptionLine(line))
    .slice(0, 4)
    .map(cleanDescription);

  return sanitizeProductDescription(parts.join(' '));
}

function buildOffer(
  catalog: ExtractedCatalogText,
  description: string,
  price: number,
  rawText: string,
  validity: { start: string | null; end: string | null },
  capturedAt: string
): ParsedOffer | null {
  if (description.length < 3 || /^\d/.test(description) || isInvalidProductDescription(description)) {
    return null;
  }

  const offer: ParsedOffer = {
    supermarketName: catalog.source.supermarketName,
    sourceName: catalog.source.sourceName,
    sourceUrl: catalog.source.sourceUrl,
    city: inferCity(rawText, catalog.source.city),
    productDescription: description.slice(0, 180),
    brand: inferBrand(description),
    packageSize: inferPackageSize(description),
    price,
    originalPrice: inferOriginalPrice(rawText, price),
    unitPrice: inferUnitPrice(rawText),
    offerStartDate: validity.start,
    offerEndDate: validity.end,
    capturedAt,
    imageUrl: catalog.pageImages?.[0] ?? null,
    cropImagePath: null,
    rawText,
    confidenceScore: scoreOffer(description, catalog.confidenceScore, validity.end),
    status: statusFromEndDate(validity.end)
  };

  return offerSchema.safeParse(offer).success ? offer : null;
}

function parseStructuredPage(
  catalog: ExtractedCatalogText,
  lines: string[],
  priceFirst: boolean,
  validity: { start: string | null; end: string | null },
  capturedAt: string
) {
  const anchors: PriceAnchor[] = lines.flatMap((line, index) => {
    const price = parsePriceOnlyLine(line);
    return price !== null && price > 0 ? [{ index, price }] : [];
  });

  const offers: ParsedOffer[] = [];

  anchors.forEach((anchor, position) => {
    const from = priceFirst ? anchor.index + 1 : (anchors[position - 1]?.index ?? -1) + 1;
    const to = priceFirst ? (anchors[position + 1]?.index ?? lines.length) : anchor.index;
    const description = collectDescription(lines, from, to);
    const rawText = lines.slice(Math.min(from, anchor.index), Math.max(to, anchor.index + 1)).join('\n').slice(0, 700);
    const offer = buildOffer(catalog, description, anchor.price, rawText, validity, capturedAt);
    if (offer) offers.push(offer);
  });

  return { offers, anchors: anchors.length };
}

function parseInlinePage(
  catalog: ExtractedCatalogText,
  lines: string[],
  validity: { start: string | null; end: string | null },
  capturedAt: string
) {
  const offers: ParsedOffer[] = [];

  lines.forEach((line, index) => {
    if (parsePriceOnlyLine(line) !== null) return;

    for (const match of line.matchAll(pricePattern)) {
      const price = parseBrazilianPrice(match[1]);
      if (!Number.isFinite(price) || price <= 0) continue;

      const description = sanitizeProductDescription(buildDescriptionCandidate(lines, index, line));
      const offer = buildOffer(catalog, description, price, compactRawContext(lines, index), validity, capturedAt);
      if (offer) offers.push(offer);
    }
  });

  return offers;
}

export function parseOffersFromCatalog(catalog: ExtractedCatalogText): ParsedOffer[] {
  if (!catalog.text.trim()) return [];

  const pages = splitPages(catalog.text);
  const catalogValidity = inferValidity(`${catalog.source.sourceName}\n${catalog.text}`);
  const priceFirst = detectPriceFirstLayout(pages);
  const capturedAt = new Date().toISOString();
  const offers: ParsedOffer[] = [];

  for (const lines of pages) {
    const pageValidity = inferValidity(lines.join('\n'));
    const validity = pageValidity.end ? pageValidity : catalogValidity;
    const structured = parseStructuredPage(catalog, lines, priceFirst, validity, capturedAt);

    offers.push(...structured.offers);
    if (structured.anchors === 0) {
      offers.push(...parseInlinePage(catalog, lines, validity, capturedAt));
    }
  }

  return offers;
}

function inferOriginalPrice(rawText: string, price: number) {
  if (!/\b(de|antes|preço normal|preco normal|listprice)\b/i.test(rawText)) {
    return null;
  }

  const prices = Array.from(rawText.matchAll(pricePattern))
    .map((match) => parseBrazilianPrice(match[1]))
    .filter((value) => value > price);

  return prices[0] ?? null;
}

function inferUnitPrice(rawText: string) {
  return rawText.match(/R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}\s*\/\s*(?:kg|l|un|100g|m²|m2)/i)?.[0] ?? null;
}

export function normalizeProductKey(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Chave estável da oferta: mesmo mercado + cidade + produto (sem acento/caixa/pontuação) + preço.
 * Não usa a data de validade, para que a mesma oferta lida em execuções diferentes
 * (ou em fontes diferentes do mesmo encarte) não vire um item novo.
 */
export function offerHash(input: Pick<ParsedOffer, 'supermarketName' | 'city' | 'productDescription' | 'price'>) {
  return createHash('sha1')
    .update(
      [
        normalizeProductKey(input.supermarketName),
        normalizeProductKey(input.city ?? ''),
        normalizeProductKey(input.productDescription),
        input.price.toFixed(2)
      ].join('|')
    )
    .digest('hex')
    .slice(0, 16);
}

export function toVtexOffer(offer: ParsedOffer): VtexOffer {
  const productId = offerHash(offer);
  const productName = offer.packageSize
    ? `${offer.productDescription}`.replace(/\s+/g, ' ')
    : offer.productDescription;

  return {
    productId,
    productName,
    brand: offer.brand,
    description: offer.productDescription,
    supermarketName: offer.supermarketName,
    seller: offer.supermarketName,
    city: offer.city,
    price: offer.price,
    listPrice: offer.originalPrice,
    available: offer.status !== 'expired',
    validFrom: offer.offerStartDate,
    validUntil: offer.offerEndDate,
    sourceUrl: offer.sourceUrl,
    catalogSourceUrl: offer.catalogSourceUrl ?? offer.sourceUrl,
    imageUrl: offer.imageUrl ?? offer.cropImagePath,
    categories: ['Supermercado', 'Ofertas'],
    rawText: offer.rawText,
    confidenceScore: offer.confidenceScore,
    status: offer.status,
    capturedAt: offer.capturedAt
  };
}

/** Na colisão, fica a oferta com validade mais longa (a de um encarte vencido perde). */
function isBetterOffer(candidate: ParsedOffer, current: ParsedOffer) {
  const candidateEnd = candidate.offerEndDate ?? '';
  const currentEnd = current.offerEndDate ?? '';
  if (candidateEnd !== currentEnd) return candidateEnd > currentEnd;
  return candidate.confidenceScore > current.confidenceScore;
}

export function dedupeOffers(offers: ParsedOffer[]) {
  const unique = new Map<string, ParsedOffer>();

  for (const offer of offers) {
    const key = offerHash(offer);
    const existing = unique.get(key);
    if (!existing || isBetterOffer(offer, existing)) {
      unique.set(key, offer);
    }
  }

  return Array.from(unique.values());
}
