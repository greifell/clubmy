import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { OfferListing } from '@/components/OfferListing';
import { SiteShell } from '@/components/SiteShell';
import { getCategories, getOffersBySupermarket, getSupermarkets } from '@/lib/offers-server';
import { pageCount, pageHref, pageTitleSuffix } from '@/lib/pagination';

async function findMarket(slug: string) {
  return (await getSupermarkets()).find((market) => market.slug === slug);
}

export async function marketMetadata(slug: string, page: number): Promise<Metadata> {
  const market = await findMarket(slug);
  if (!market) return {};
  return {
    title: `Encarte e ofertas ${market.name} desta semana${pageTitleSuffix(page)} | ClubMy`,
    description: `Todas as ofertas do encarte ${market.name} em Santa Catarina, organizadas por preço e validade.`,
    alternates: { canonical: pageHref(`/supermercados/${market.slug}`, page) }
  };
}

export async function MarketView({ slug, page }: { slug: string; page: number }) {
  const market = await findMarket(slug);
  if (!market) notFound();

  const offers = await getOffersBySupermarket(market.name);
  if (page > pageCount(offers.length)) notFound();
  const cities = Array.from(new Set(offers.map((offer) => offer.supermarket.city))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <SiteShell>
      <OfferListing
        eyebrow="Supermercado"
        title={`Ofertas ${market.name}`}
        intro={
          <p>
            {offers.length} {offers.length === 1 ? 'oferta' : 'ofertas'} do encarte {market.name}
            {cities.length ? ` (${cities.join(', ')})` : ''}. Clique no ícone de cada oferta para abrir o encarte
            original e conferir as condições.
          </p>
        }
        offers={offers}
        basePath={`/supermercados/${market.slug}`}
        page={page}
        related={[
          {
            title: 'Outros supermercados',
            links: (await getSupermarkets()).filter((s) => s.slug !== market.slug).map((s) => ({ href: `/supermercados/${s.slug}`, label: s.name }))
          },
          { title: 'Categorias', links: (await getCategories()).map((c) => ({ href: `/categorias/${c.slug}`, label: c.name })) }
        ]}
      />
    </SiteShell>
  );
}
