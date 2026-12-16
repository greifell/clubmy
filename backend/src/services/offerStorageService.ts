import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { ParsedOffer, VtexOffer, VtexOffersFile } from '../types/catalogOffers.js';
import { dedupeOffers, offerHash, sanitizeProductDescription, toVtexOffer } from './offerParserService.js';
import { logOfferCollector } from './offerLoggerService.js';

const rootDir = process.cwd().endsWith('backend')
  ? path.resolve(process.cwd(), '..')
  : process.cwd();

const dataDir = path.join(rootDir, 'public', 'data');
const frontendDataDir = path.join(rootDir, 'frontend', 'public', 'data');
const archiveDir = path.join(rootDir, 'archive');
const offersPath = path.join(dataDir, 'offers-vtex.json');
const frontendOffersPath = path.join(frontendDataDir, 'offers-vtex.json');
const expiredPath = path.join(archiveDir, 'expired-offers.json');

async function readExistingOffers(): Promise<VtexOffer[]> {
  try {
    const file = await readFile(offersPath, 'utf8');
    const parsed = JSON.parse(file) as VtexOffersFile;
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
}

async function readExpiredOffers(): Promise<VtexOffer[]> {
  try {
    const file = await readFile(expiredPath, 'utf8');
    const parsed = JSON.parse(file) as VtexOffersFile;
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
}

function isExpired(offer: VtexOffer) {
  if (!offer.validUntil) return false;
  return new Date(`${offer.validUntil}T23:59:59`) < new Date();
}

function sanitizeVtexOffer(offer: VtexOffer) {
  const productName = sanitizeProductDescription(offer.productName);
  const description = sanitizeProductDescription(offer.description);
  const resolvedName = productName || description;

  if (!resolvedName) return null;

  return {
    ...offer,
    productName: resolvedName,
    description: description || resolvedName
  };
}

function keyFromVtex(offer: VtexOffer) {
  return offerHash({
    supermarketName: offer.supermarketName,
    city: offer.city,
    productDescription: offer.productName || offer.description,
    price: offer.price
  });
}

function dedupeVtex(offers: VtexOffer[]) {
  const unique = new Map<string, VtexOffer>();

  for (const offer of offers) {
    const key = keyFromVtex(offer);
    const existing = unique.get(key);
    const offerEnd = offer.validUntil ?? '';
    const existingEnd = existing?.validUntil ?? '';
    const better = !existing || offerEnd > existingEnd || (offerEnd === existingEnd && (offer.confidenceScore ?? 0) >= (existing.confidenceScore ?? 0));
    if (better) {
      unique.set(key, { ...offer, productId: key });
    }
  }

  return Array.from(unique.values());
}

const STALE_UNDATED_DAYS = Number(process.env.COLLECT_OFFERS_UNDATED_MAX_DAYS ?? 7);

function isStaleUndated(offer: VtexOffer) {
  if (offer.validUntil) return false;
  if (!offer.capturedAt) return true;
  const ageMs = Date.now() - new Date(offer.capturedAt).getTime();
  return ageMs > STALE_UNDATED_DAYS * 24 * 60 * 60 * 1000;
}

/** Texto ilegível (PDF binário lido como texto) que versões antigas gravaram no JSON. */
function looksLikeGarbage(offer: VtexOffer) {
  const name = offer.productName ?? '';
  const weird = name.match(/[\u0000-\u0008\u000e-\u001f\ufffd]/g)?.length ?? 0;
  return weird > 0 || offer.rawText?.includes('\ufffd');
}

function sortOffers(offers: VtexOffer[]) {
  return [...offers].sort((a, b) => {
    const market = a.supermarketName.localeCompare(b.supermarketName, 'pt-BR');
    if (market !== 0) return market;
    return a.productName.localeCompare(b.productName, 'pt-BR');
  });
}

function saoPauloTimestamp(date = new Date()) {
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return `${local.toISOString().slice(0, 19)}-03:00`;
}

export async function saveOffersFile(newParsedOffers: ParsedOffer[], refreshedSources: Set<string>) {
  await mkdir(dataDir, { recursive: true });
  await mkdir(frontendDataDir, { recursive: true });
  await mkdir(archiveDir, { recursive: true });

  const existingOffers = (await readExistingOffers())
    .filter((offer) => !looksLikeGarbage(offer))
    .map(sanitizeVtexOffer)
    .filter((offer): offer is VtexOffer => Boolean(offer));
  const newOffers = dedupeOffers(newParsedOffers)
    .map(toVtexOffer)
    .map(sanitizeVtexOffer)
    .filter((offer): offer is VtexOffer => Boolean(offer));

  // Cada encarte (fonte) lido nesta execução tem as ofertas substituídas por completo.
  // Ofertas de fontes que falharam ou não foram lidas agora ficam até vencerem, para que
  // uma falha parcial (ex.: um dos PDFs do mercado fora do ar) não apague ofertas válidas.
  // Casa pelo endereço do PDF ou pelo endereço fixo do encarte: o mesmo PDF pode ser lido
  // direto (e a página do Flipsnack pulada como conteúdo repetido) ou pela página.
  const fromRefreshedSource = (offer: VtexOffer) =>
    refreshedSources.has(offer.sourceUrl) ||
    (offer.catalogSourceUrl !== undefined && refreshedSources.has(offer.catalogSourceUrl));
  const kept = existingOffers.filter((offer) => !fromRefreshedSource(offer) && !isStaleUndated(offer));
  const replaced = existingOffers.filter(fromRefreshedSource);

  const allOffers = dedupeVtex([...kept, ...newOffers]);
  const replacedExpired = replaced.filter((offer) => isExpired(offer) || offer.status === 'expired');
  const activeOffers = sortOffers(allOffers.filter((offer) => !isExpired(offer) && offer.status !== 'expired'));
  const expiredOffers = sortOffers([
    ...allOffers.filter((offer) => isExpired(offer) || offer.status === 'expired'),
    ...replacedExpired
  ]);
  const archivedOffers = sortOffers(
    dedupeVtex([...(await readExpiredOffers()), ...expiredOffers].filter((offer) => !looksLikeGarbage(offer)))
  );

  const output: VtexOffersFile = {
    generatedAt: saoPauloTimestamp(),
    total: activeOffers.length,
    items: activeOffers
  };

  const expiredOutput: VtexOffersFile = {
    generatedAt: saoPauloTimestamp(),
    total: archivedOffers.length,
    items: archivedOffers
  };

  const tempPath = `${offersPath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  await rename(tempPath, offersPath);
  await writeFile(frontendOffersPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  if (expiredOutput.items.length > 0) {
    await writeFile(expiredPath, `${JSON.stringify(expiredOutput, null, 2)}\n`, 'utf8');
  }

  await logOfferCollector('offers file saved', {
    path: offersPath,
    frontendPath: frontendOffersPath,
    active: output.total,
    expired: expiredOutput.total
  });

  return output;
}
