import type { Request, Response } from 'express';
import { Category } from '@prisma/client';
import { z } from 'zod';

import { compareProduct, listOffers, listRegions, listSupermarkets } from '../services/offerService.js';
import { rankBestOffers } from '../services/rankingService.js';

const offerQuerySchema = z.object({
  city: z.string().optional(),
  category: z.nativeEnum(Category).optional(),
  search: z.string().optional(),
  supermarket: z.string().optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  pageSize: z.coerce.number().int().min(1).max(5000).optional()
});

const DEFAULT_PAGE_SIZE_WHEN_PAGED = 2000;

export async function getRegions(_req: Request, res: Response) {
  const data = await listRegions();
  res.json(data);
}

export async function getSupermarkets(req: Request, res: Response) {
  const city = typeof req.query.city === 'string' ? req.query.city : undefined;
  const data = await listSupermarkets(city);
  res.json(data);
}

export async function getOffers(req: Request, res: Response) {
  const parseResult = offerQuerySchema.safeParse(req.query);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Parâmetros inválidos', details: parseResult.error.format() });
  }

  const { page, pageSize, ...filters } = parseResult.data;
  // Sem "page", mantém o comportamento antigo (até 5.000 ofertas numa resposta só).
  const paging = page
    ? { page, pageSize: pageSize ?? DEFAULT_PAGE_SIZE_WHEN_PAGED }
    : { page: 1, pageSize: pageSize ?? 5000 };
  const { offers, hasMore } = await listOffers(filters, paging);
  const ranked = rankBestOffers(offers as never);
  return res.json({ offers: ranked, total: ranked.length, page: paging.page, pageSize: paging.pageSize, hasMore });
}


export async function getCompare(req: Request, res: Response) {
  const product = typeof req.query.product === 'string' ? req.query.product : '';

  if (!product) {
    return res.status(400).json({ error: 'Informe o parâmetro product.' });
  }

  const offers = await compareProduct(product);
  const ranked = rankBestOffers(offers as never);

  return res.json({
    product,
    bestOffer: ranked[0] ?? null,
    offers: ranked
  });
}

export async function getCategories(_req: Request, res: Response) {
  const categories = Object.values(Category);

  res.json(categories);
}