import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { OfferListing } from '@/components/OfferListing';
import { SiteShell } from '@/components/SiteShell';
import { getCities, getOffersByCity, getSupermarkets } from '@/lib/offers-server';
import { pageCount, pageHref, pageTitleSuffix } from '@/lib/pagination';

async function findCity(slug: string) {
  return (await getCities()).find((city) => city.slug === slug);
}

export async function cityMetadata(slug: string, page: number): Promise<Metadata> {
  const city = await findCity(slug);
  if (!city) return {};
  return {
    title: `Ofertas de supermercado em ${city.name} hoje${pageTitleSuffix(page)} | ClubMy`,
    description: `Compare os preços dos encartes dos supermercados de ${city.name} (SC) e encontre o menor preço antes de ir ao mercado.`,
    alternates: { canonical: pageHref(`/ofertas/${city.slug}`, page) }
  };
}

export async function CityView({ slug, page }: { slug: string; page: number }) {
  const city = await findCity(slug);
  if (!city) notFound();

  const offers = await getOffersByCity(city.name);
  if (page > pageCount(offers.length)) notFound();
  const markets = Array.from(new Set(offers.map((offer) => offer.supermarket.name))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <SiteShell>
      <OfferListing
        eyebrow={`${city.name} · SC`}
        title={`Ofertas de supermercado em ${city.name}`}
        intro={
          <p>
            {offers.length} {offers.length === 1 ? 'oferta válida' : 'ofertas válidas'} nos encartes
            {markets.length ? ` de ${markets.join(', ')}` : ''}, do menor para o maior preço. Os preços valem até a data
            indicada em cada oferta e podem variar por loja.
          </p>
        }
        offers={offers}
        basePath={`/ofertas/${city.slug}`}
        page={page}
        related={[
          {
            title: 'Outras cidades',
            links: (await getCities()).filter((c) => c.slug !== city.slug).map((c) => ({ href: `/ofertas/${c.slug}`, label: c.name }))
          },
          {
            title: 'Supermercados',
            links: (await getSupermarkets()).map((s) => ({ href: `/supermercados/${s.slug}`, label: s.name }))
          }
        ]}
      />
    </SiteShell>
  );
}
