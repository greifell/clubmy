import axios from 'axios';
import * as cheerio from 'cheerio';
import path from 'node:path';
import { readdir, stat } from 'node:fs/promises';

import { supermarketCatalogs } from '../data/supermarkets.js';
import type { CatalogSource, CatalogSourceType, SupermarketCatalogConfig } from '../types/catalogOffers.js';
import { logOfferCollector } from './offerLoggerService.js';

const REQUEST_HEADERS = {
  'user-agent': 'ClubMyOffersBot/1.0 (+https://www.clubmy.com.br; catalog discovery)',
  accept: 'text/html,application/pdf,image/*;q=0.9,*/*;q=0.8'
};

const rootDir = process.cwd().endsWith('backend')
  ? path.resolve(process.cwd(), '..')
  : process.cwd();

const manualCatalogDirs = [
  path.join(rootDir, 'input_catalogs'),
  path.join(rootDir, 'oferta')
];

function absoluteUrl(url: string, baseUrl: string) {
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return null;
  }
}

/** Classifica só pela URL (o texto do link não entra, para não confundir ".pdf Encarte"). */
function guessSourceType(url: string): CatalogSourceType | null {
  const lower = url.toLowerCase().replaceAll('&amp;', '&');

  if (lower.includes('flipsnack.com/') && !/\.(?:png|jpe?g|webp|svg|css|js)(?:\?|#|$)/.test(lower)) return 'flipsnack';
  if (/\.pdf(?:\?|#|$)/.test(lower)) return 'pdf';
  return null;
}

const ignoredPdfPattern = /regulamento|privacidade|pol[ií]tica|etica|ética|lgpd|termo|contrato|curriculo|card[aá]pio/i;
const catalogPagePattern = /encarte|ofertas?|tabloide|folheto|promo/i;

function isNoisyAsset(url: string, label = '') {
  const value = `${url} ${label}`.toLowerCase();
  return ignoredPdfPattern.test(value) || value.includes('whatsapp.com');
}

function inferCity(text: string, cities: string[]) {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lower = normalize(text);
  return cities.find((city) => lower.includes(normalize(city)));
}

async function fetchHtml(url: string) {
  const response = await axios.get<string>(url, {
    headers: REQUEST_HEADERS,
    timeout: 20000,
    maxRedirects: 5,
    responseType: 'text',
    validateStatus: (status) => status >= 200 && status < 400
  });

  return response.data;
}

type DiscoveredPage = { sources: CatalogSource[]; catalogPages: string[] };

async function discoverFromUrl(config: SupermarketCatalogConfig, url: string): Promise<DiscoveredPage> {
  try {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    const sources = new Map<string, CatalogSource>();
    const catalogPages = new Set<string>();
    const discoveredAt = new Date().toISOString();
    const pageHost = new URL(url).host;

    const addSource = (rawUrl: string, label: string) => {
      const sourceUrl = absoluteUrl(rawUrl.replaceAll('\\/', '/').replaceAll('&amp;', '&').replace(/[),.]+$/, ''), url);
      if (!sourceUrl || isNoisyAsset(sourceUrl, label)) return;

      const type = guessSourceType(sourceUrl);
      if (!type) return;

      const context = `${label} ${decodeURIComponent(sourceUrl)}`;
      sources.set(sourceUrl, {
        supermarketName: config.supermarketName,
        sourceName: label.trim().slice(0, 80) || config.supermarketName,
        sourceUrl,
        type,
        city: inferCity(context, config.cities) ?? config.city,
        discoveredAt
      });
    };

    $('a[href], iframe[src], embed[src], object[data]').each((_, element) => {
      const el = $(element);
      const href = el.attr('href') ?? el.attr('src') ?? el.attr('data');
      if (!href) return;

      const label = [el.text(), el.attr('aria-label'), el.attr('title'), el.closest('section, div').find('h1,h2,h3,h4,h5,h6').first().text()]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      addSource(href, label);

      // Páginas do próprio site do mercado com o encarte (ex.: mmrosso.com/encarte).
      const pageUrl = absoluteUrl(href, url);
      if (pageUrl && new URL(pageUrl).host === pageHost && !guessSourceType(pageUrl) && catalogPagePattern.test(`${pageUrl} ${label}`)) {
        catalogPages.add(pageUrl.split('#')[0]);
      }
    });

    // Links que só aparecem dentro de JSON/scripts (Wix, Linktree).
    const decodedHtml = html.replaceAll('&quot;', '"').replaceAll('&#34;', '"').replaceAll('&amp;', '&');
    const embedded = decodedHtml.match(/https?:\\?\/\\?\/[^"'\s<>]+?(?:\.pdf|flipsnack\.com\/[^"'\s<>]+)[^"'\s<>]*/gi) ?? [];
    for (const rawUrl of embedded) {
      const cleaned = rawUrl.replaceAll('\\/', '/');
      const sourceUrl = absoluteUrl(cleaned, url);
      if (sourceUrl && !sources.has(sourceUrl)) addSource(cleaned, '');
    }

    await logOfferCollector('catalog discovery completed', {
      supermarketName: config.supermarketName,
      url,
      total: sources.size,
      sources: Array.from(sources.keys()),
      catalogPages: Array.from(catalogPages)
    });

    return { sources: Array.from(sources.values()), catalogPages: Array.from(catalogPages) };
  } catch (error) {
    await logOfferCollector('catalog discovery failed', {
      supermarketName: config.supermarketName,
      url,
      error: error instanceof Error ? error.message : error
    });
    return { sources: [], catalogPages: [] };
  }
}

const MAX_CATALOG_PAGES_PER_SITE = 5;

export async function discoverRemoteCatalogs(): Promise<CatalogSource[]> {
  const allSources: CatalogSource[] = [];

  for (const config of supermarketCatalogs) {
    const visited = new Set<string>();
    const queue = [config.siteUrl, ...(config.extraUrls ?? [])];
    let followed = 0;

    while (queue.length > 0) {
      const url = queue.shift()!;
      if (visited.has(url)) continue;
      visited.add(url);

      const result = await discoverFromUrl(config, url);
      allSources.push(...result.sources);

      // Segue um nível de páginas de encarte encontradas no site.
      if (url === config.siteUrl) {
        for (const page of result.catalogPages) {
          if (followed >= MAX_CATALOG_PAGES_PER_SITE) break;
          if (!visited.has(page)) {
            queue.push(page);
            followed += 1;
          }
        }
      }
    }
  }

  return Array.from(new Map(allSources.map((source) => [source.sourceUrl, source])).values());
}

export async function discoverManualCatalogs(): Promise<CatalogSource[]> {
  const sources: CatalogSource[] = [];

  for (const manualCatalogDir of manualCatalogDirs) {
    try {
      const files = await readdir(manualCatalogDir);
      const folderName = path.basename(manualCatalogDir);

      for (const file of files) {
        const localPath = path.join(manualCatalogDir, file);
        const fileStat = await stat(localPath);
        if (!fileStat.isFile()) continue;

        const lower = file.toLowerCase();
        const supported =
          lower.endsWith('.pdf') ||
          lower.endsWith('.png') ||
          lower.endsWith('.jpg') ||
          lower.endsWith('.jpeg') ||
          lower.endsWith('.webp');

        if (!supported) continue;

        sources.push({
          supermarketName: inferManualSupermarket(`${folderName} ${file}`),
          sourceName: `${folderName}/${file}`,
          sourceUrl: `manual://${folderName}/${file}`,
          type: lower.endsWith('.pdf') ? 'pdf' : 'image',
          city: inferManualCity(`${folderName} ${file}`),
          localPath,
          discoveredAt: fileStat.mtime.toISOString()
        });
      }
    } catch (error) {
      await logOfferCollector('manual catalog directory skipped', {
        directory: manualCatalogDir,
        error: error instanceof Error ? error.message : error
      });
    }
  }

  await logOfferCollector('manual catalog discovery completed', {
    directories: manualCatalogDirs,
    total: sources.length
  });

  return sources;
}

function inferManualSupermarket(fileName: string) {
  const lower = fileName.toLowerCase();
  if (lower.includes('moniari')) return 'Super Moniari';
  if (lower.includes('rosso') || lower.includes('mm')) return 'MM Rosso';
  return 'Manual WhatsApp';
}

function inferManualCity(fileName: string) {
  const cities = supermarketCatalogs.flatMap((config) => config.cities);
  return inferCity(fileName, cities);
}
