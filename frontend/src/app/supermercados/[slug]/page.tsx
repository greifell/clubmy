import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { OfferListing } from '@/components/OfferListing';
import { SiteShell } from '@/components/SiteShell';
import { getCategories, getOffersBySupermarket, getSupermarkets } from '@/lib/offers-server';

export const revalidate = 21600;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getSupermarkets().map(({ slug }) => ({ slug }));
}

function findMarket(slug: string) {
  return getSupermarkets().find((market) => market.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const market = findMarket((await params).slug);
  if (!market) return {};
  return {
    title: `Encarte e ofertas ${market.name} desta semana | ClubMy`,
    description: `Todas as ofertas do encarte ${market.name} em Santa Catarina, organizadas por preço e validade.`,
    alternates: { canonical: `/supermercados/${market.slug}` }
  };
}

export default async function SupermarketPage({ params }: Props) {
  const market = findMarket((await params).slug);
  if (!market) notFound();

  const offers = getOffersBySupermarket(market.name);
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
        related={[
          {
            title: 'Outros supermercados',
            links: getSupermarkets().filter((s) => s.slug !== market.slug).map((s) => ({ href: `/supermercados/${s.slug}`, label: s.name }))
          },
          { title: 'Categorias', links: getCategories().map((c) => ({ href: `/categorias/${c.slug}`, label: c.name })) }
        ]}
      />
    </SiteShell>
  );
}
