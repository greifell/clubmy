import type { MetadataRoute } from 'next';

import { getCategories, getCities, getGeneratedAt, getSupermarkets } from '@/lib/offers-server';
import { SITE_URL } from '@/lib/site';

export const revalidate = 21600;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = getGeneratedAt() ?? new Date().toISOString();
  const pages = ['', '/ofertas', '/sobre', '/contato', '/privacidade', '/termos'].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: path === '' || path === '/ofertas' ? ('daily' as const) : ('monthly' as const)
  }));

  return [
    ...pages,
    ...getCities().map(({ slug }) => ({ url: `${SITE_URL}/ofertas/${slug}`, lastModified, changeFrequency: 'daily' as const })),
    ...getSupermarkets().map(({ slug }) => ({ url: `${SITE_URL}/supermercados/${slug}`, lastModified, changeFrequency: 'daily' as const })),
    ...getCategories().map(({ slug }) => ({ url: `${SITE_URL}/categorias/${slug}`, lastModified, changeFrequency: 'daily' as const }))
  ];
}
